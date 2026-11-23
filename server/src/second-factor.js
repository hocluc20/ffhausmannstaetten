/**
 * Zweite Anmeldestufe ("2FA").
 *
 * Derzeit eine Methode: ein zusaetzliches, gemeinsames Sicherheitspasswort
 * ("shared-password"). Das ist ausdruecklich KEINE echte
 * Zwei-Faktor-Authentifizierung (zweimal Wissen statt Wissen + Besitz),
 * erschwert aber die Uebernahme eines einzelnen Kontos erheblich.
 *
 * Aufbau fuer spaetere Erweiterung:
 *   - Jede Methode hat einen Namen und eine verify()-Funktion.
 *   - methodsFor(user) entscheidet, welche Methode ein Konto braucht.
 *     Fuer TOTP (Authenticator-App) kommt eine Spalte totp_secret an users
 *     und eine Methode "totp" hinzu; Anmelde-Ablauf und Routen bleiben gleich.
 *
 * Ablauf: Nach korrektem Benutzerpasswort gibt es nur eine kurzlebige
 * "Anmelde-Herausforderung" (5 Minuten, hoechstens 5 Versuche), noch keine
 * Sitzung. Erst wenn auch die zweite Stufe stimmt, entsteht die Sitzung.
 * Das Token der Herausforderung liegt nur als SHA-256 in der Datenbank.
 *
 * Das Sicherheitspasswort selbst wird ausschliesslich als Argon2id-Hash
 * gespeichert (in Node eingebaut, crypto.argon2) und nie ausgegeben.
 */
const crypto = require("crypto");
const { promisify } = require("util");
const { db } = require("./db");

const argon2 = promisify(crypto.argon2);

db.exec(`
  CREATE TABLE IF NOT EXISTS auth_second_factor (
    method     TEXT PRIMARY KEY,
    secret     TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS login_challenges (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    method     TEXT NOT NULL,
    remember   INTEGER NOT NULL DEFAULT 0,
    attempts   INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL
  );
`);

/* ----------------------------------------------------------- Argon2id */

/** OWASP-Empfehlung: Argon2id, 64 MiB, 3 Durchlaeufe, Parallelitaet 1. */
const PARAMS = { memory: 65536, passes: 3, parallelism: 1, tagLength: 32 };
const MIN_LENGTH = 12;

const hash = async (secret) => {
  const nonce = crypto.randomBytes(16);
  const tag = await argon2("argon2id", { message: String(secret).normalize("NFKC"), nonce, ...PARAMS });
  // PHC-Format: Parameter stehen im Hash, damit sie spaeter erhoeht werden koennen.
  return `$argon2id$v=19$m=${PARAMS.memory},t=${PARAMS.passes},p=${PARAMS.parallelism}$${nonce.toString("base64")}$${tag.toString("base64")}`;
};

const verifyHash = async (secret, stored) => {
  const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/.exec(String(stored || ""));
  if (!match || typeof secret !== "string" || secret.length > 256) return false;
  const [, memory, passes, parallelism, nonce, tag] = match;
  const expected = Buffer.from(tag, "base64");
  const actual = await argon2("argon2id", {
    message: secret.normalize("NFKC"),
    nonce: Buffer.from(nonce, "base64"),
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    tagLength: expected.length,
  });
  return crypto.timingSafeEqual(actual, expected);
};

/** Fuer gleiche Antwortzeit, wenn kein Hash vorliegt. */
let dummy = null;
const dummyHash = async () => (dummy ??= await hash(crypto.randomBytes(24).toString("hex")));

/* -------------------------------------------------------------- Methoden */

const sharedSecret = () =>
  db.prepare("SELECT secret FROM auth_second_factor WHERE method = 'shared-password'").get()?.secret;

const METHODS = {
  "shared-password": {
    label: "Zusätzliches Sicherheitspasswort (2FA)",
    verify: async (_user, input) => {
      const stored = sharedSecret();
      if (!stored) {
        await verifyHash(String(input ?? ""), await dummyHash());
        return false;
      }
      return verifyHash(input, stored);
    },
  },
  // Spaeter: totp: { label: "Code aus der Authenticator-App", verify: (user, code) => ... }
};

/** Welche zweite Stufe ein Konto braucht. */
const methodsFor = (/* user */) => ["shared-password"];

const isConfigured = () => Boolean(sharedSecret());

const validateSecret = (secret) => {
  if (typeof secret !== "string" || secret.length < MIN_LENGTH) {
    return `Das Sicherheitspasswort muss mindestens ${MIN_LENGTH} Zeichen lang sein.`;
  }
  if (secret.length > 256) return "Das Sicherheitspasswort ist zu lang.";
  return null;
};

/** Setzt das gemeinsame Sicherheitspasswort; beendet alle laufenden Anmeldungen. */
const setSharedPassword = async (secret) => {
  const problem = validateSecret(secret);
  if (problem) throw Object.assign(new Error(problem), { status: 400 });
  db.prepare(`
    INSERT INTO auth_second_factor (method, secret, updated_at)
    VALUES ('shared-password', ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    ON CONFLICT(method) DO UPDATE SET secret = excluded.secret, updated_at = excluded.updated_at
  `).run(await hash(secret));
  db.prepare("DELETE FROM login_challenges").run();
};

/* -------------------------------------------------------- Herausforderung */

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

/** Nach korrektem Benutzerpasswort: Herausforderung fuer die zweite Stufe. */
const createChallenge = (userId, { remember = false } = {}) => {
  db.prepare("DELETE FROM login_challenges WHERE expires_at < ? OR user_id = ?").run(Date.now(), userId);
  const token = crypto.randomBytes(32).toString("base64url");
  const method = methodsFor()[0];
  db.prepare(`
    INSERT INTO login_challenges (token_hash, user_id, method, remember, expires_at) VALUES (?, ?, ?, ?, ?)
  `).run(sha256(token), userId, method, remember ? 1 : 0, Date.now() + CHALLENGE_TTL_MS);
  return { token, method, label: METHODS[method].label, maxAge: CHALLENGE_TTL_MS };
};

/**
 * Prueft die zweite Stufe. Ergebnis:
 *   { ok: true, userId, remember }       - Sitzung darf erstellt werden
 *   { ok: false, restart: true, ... }    - Herausforderung ungueltig/verbraucht
 *   { ok: false, userId, remaining }     - falsche Eingabe, erneut versuchen
 */
const verifyChallenge = async (token, input) => {
  if (typeof token !== "string" || token.length > 100) return { ok: false, restart: true };
  const key = sha256(token);
  const row = db.prepare("SELECT * FROM login_challenges WHERE token_hash = ?").get(key);
  if (!row || row.expires_at < Date.now()) {
    if (row) db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
    // Gleiche Rechenzeit wie bei einer echten Pruefung.
    await verifyHash(String(input ?? ""), await dummyHash());
    return { ok: false, restart: true };
  }

  const method = METHODS[row.method];
  const valid = method ? await method.verify({ id: row.user_id }, input) : false;
  if (valid) {
    db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
    return { ok: true, userId: row.user_id, remember: row.remember === 1 };
  }

  const attempts = row.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) {
    db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
    return { ok: false, restart: true, userId: row.user_id };
  }
  db.prepare("UPDATE login_challenges SET attempts = ? WHERE token_hash = ?").run(attempts, key);
  return { ok: false, userId: row.user_id, remaining: MAX_ATTEMPTS - attempts };
};

const cancelChallenge = (token) => {
  if (typeof token === "string") db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(sha256(token));
};

/**
 * Einrichtung ueber Umgebungsvariable: FF_2FA_PASSWORD wird beim Start
 * gehasht gespeichert. Danach die Variable wieder entfernen - gespeichert
 * bleibt nur der Hash.
 */
const initFromEnvironment = async () => {
  const fromEnv = process.env.FF_2FA_PASSWORD;
  if (!fromEnv) return false;
  delete process.env.FF_2FA_PASSWORD;
  const current = sharedSecret();
  if (current && (await verifyHash(fromEnv, current))) return false;
  await setSharedPassword(fromEnv);
  return true;
};

module.exports = {
  MIN_LENGTH,
  METHODS,
  isConfigured,
  setSharedPassword,
  createChallenge,
  verifyChallenge,
  cancelChallenge,
  initFromEnvironment,
  hash,
  verifyHash,
};
