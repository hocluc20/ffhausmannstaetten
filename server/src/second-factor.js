/**
 * Zweite Anmeldestufe: Authenticator-App (TOTP) mit Backup-Codes.
 *
 * Ablauf nach korrektem Benutzerpasswort - es gibt noch keine Sitzung, nur
 * eine kurzlebige "Anmelde-Herausforderung" (Cookie, nur als SHA-256 in der
 * Datenbank, hoechstens 5 Versuche):
 *
 *   Konto mit eingerichteter App  ->  Code aus der App (oder ein Backup-Code)
 *                                     -> Sitzung
 *   Konto ohne App (Bestand, neu  ->  bisheriges gemeinsames Sicherheits-
 *   angelegt oder zurueckgesetzt)     passwort -> Einrichtung der App
 *                                     (QR-Code, Code bestaetigen) -> 10
 *                                     Backup-Codes -> erst dann Sitzung
 *
 * So bleiben bestehende Konten unveraendert nutzbar und richten die App beim
 * naechsten Login zwingend ein. Das gemeinsame Sicherheitspasswort schuetzt
 * dabei die Einrichtung: wer nur das Benutzerpasswort kennt, kann keine
 * eigene App hinterlegen. Nach der Einrichtung wird es fuer dieses Konto
 * nicht mehr abgefragt.
 *
 * TOTP nach RFC 6238 (SHA-1, 6 Stellen, 30 s - kompatibel mit allen
 * gaengigen Apps), mit Node-Bordmitteln berechnet. Ein Code gilt +-30 s und
 * nur einmal (letzter verwendeter Zeitschritt wird gespeichert).
 * Backup-Codes: 10 Stueck, je 80 Bit Zufall, nur als SHA-256 gespeichert,
 * jeder genau einmal verwendbar.
 *
 * Das gemeinsame Sicherheitspasswort liegt nur als Argon2id-Hash vor
 * (in Node eingebaut, crypto.argon2) und wird nie ausgegeben.
 */
const crypto = require("crypto");
const { promisify } = require("util");
const qrcode = require("qrcode-generator");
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

  -- Authenticator-App je Konto. confirmed_at NULL = Einrichtung begonnen,
  -- aber noch nicht mit einem Code bestaetigt (gilt dann nicht).
  CREATE TABLE IF NOT EXISTS user_totp (
    user_id      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret       TEXT    NOT NULL,
    confirmed_at TEXT,
    last_step    INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS user_backup_codes (
    id         INTEGER PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash  TEXT    NOT NULL,
    used_at    TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_backup_codes_user ON user_backup_codes(user_id);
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

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

/* ---------------------------------------- Gemeinsames Sicherheitspasswort */

const sharedSecret = () =>
  db.prepare("SELECT secret FROM auth_second_factor WHERE method = 'shared-password'").get()?.secret;

const verifyShared = async (input) => {
  const stored = sharedSecret();
  if (!stored) {
    await verifyHash(String(input ?? ""), await dummyHash());
    return false;
  }
  return verifyHash(typeof input === "string" ? input : "", stored);
};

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

/* ---------------------------------------------------------------- TOTP */

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const DIGITS = 6;
const ISSUER = "FF Hausmannstätten";

const base32Encode = (buffer) => {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
};

const base32Decode = (text) => {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of text.replace(/[\s=-]/g, "").toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error("Ungültiges Base32");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
};

const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

/** RFC 4226/6238: Code fuer einen Zeitschritt. */
const codeAt = (secretBase32, step) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", base32Decode(secretBase32)).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const binary = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
};

/**
 * Prueft einen Code gegen ein Geheimnis: aktueller Zeitschritt +-1, nur
 * Schritte nach `lastStep` (kein zweites Verwenden desselben Codes).
 * Liefert den getroffenen Schritt oder null.
 */
const matchCode = (secretBase32, input, lastStep, now = Date.now()) => {
  const code = String(input ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const step = currentStep(now);
  let hit = null;
  // Immer alle drei Schritte rechnen - gleiche Laufzeit, egal welcher passt.
  for (const candidate of [step - 1, step, step + 1]) {
    const expected = codeAt(secretBase32, candidate);
    const same = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code));
    if (same && candidate > lastStep && hit === null) hit = candidate;
  }
  return hit;
};

const totpRow = (userId) => db.prepare("SELECT * FROM user_totp WHERE user_id = ?").get(userId);

/** Hat das Konto eine bestaetigte Authenticator-App? */
const hasTotp = (userId) => Boolean(totpRow(userId)?.confirmed_at);

/** Code aus der App fuer ein eingerichtetes Konto pruefen (und verbrauchen). */
const verifyTotp = (userId, input, now = Date.now()) => {
  const row = totpRow(userId);
  if (!row?.confirmed_at) return false;
  const step = matchCode(row.secret, input, row.last_step, now);
  if (step === null) return false;
  db.prepare("UPDATE user_totp SET last_step = ? WHERE user_id = ?").run(step, userId);
  return true;
};

/** otpauth-Adresse und QR-Code (SVG als data-URL) fuer die Einrichtung. */
const provisioning = (username, secret) => {
  const label = encodeURIComponent(`${ISSUER}:${username}`);
  const otpauth = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
  const qr = qrcode(0, "M");
  qr.addData(otpauth);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
  return {
    secret: secret.match(/.{1,4}/g).join(" "),
    otpauth,
    qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  };
};

/** Einrichtung beginnen: neues, noch unbestaetigtes Geheimnis. */
const beginEnrollment = (userId) => {
  if (hasTotp(userId)) throw Object.assign(new Error("Die Authenticator-App ist bereits eingerichtet."), { status: 409 });
  const secret = base32Encode(crypto.randomBytes(20));
  db.prepare(`
    INSERT INTO user_totp (user_id, secret, confirmed_at, last_step) VALUES (?, ?, NULL, 0)
    ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, confirmed_at = NULL, last_step = 0
  `).run(userId, secret);
  const user = db.prepare("SELECT username FROM users WHERE id = ?").get(userId);
  return provisioning(user?.username ?? "konto", secret);
};

/** Einrichtung abschliessen: Code aus der App bestaetigt das Geheimnis. */
const confirmEnrollment = (userId, input, now = Date.now()) => {
  const row = totpRow(userId);
  if (!row || row.confirmed_at) return false;
  const step = matchCode(row.secret, input, 0, now);
  if (step === null) return false;
  db.prepare("UPDATE user_totp SET confirmed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), last_step = ? WHERE user_id = ?")
    .run(step, userId);
  return true;
};

/* ---------------------------------------------------------- Backup-Codes */

const BACKUP_COUNT = 10;
const normalizeBackup = (input) => String(input ?? "").replace(/[\s-]/g, "").toUpperCase();

/** Neue Backup-Codes (ersetzen alle bisherigen); Klartext nur in der Rueckgabe. */
const generateBackupCodes = (userId) => {
  const codes = Array.from({ length: BACKUP_COUNT }, () =>
    base32Encode(crypto.randomBytes(10)).match(/.{4}/g).join("-"),
  );
  db.transaction(() => {
    db.prepare("DELETE FROM user_backup_codes WHERE user_id = ?").run(userId);
    const insert = db.prepare("INSERT INTO user_backup_codes (user_id, code_hash) VALUES (?, ?)");
    for (const code of codes) insert.run(userId, sha256(normalizeBackup(code)));
  })();
  return codes;
};

/** Backup-Code pruefen und dabei verbrauchen. */
const useBackupCode = (userId, input) => {
  const code = normalizeBackup(input);
  if (!/^[A-Z2-7]{16}$/.test(code)) return false;
  const result = db.prepare(`
    UPDATE user_backup_codes SET used_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
    WHERE user_id = ? AND code_hash = ? AND used_at IS NULL
  `).run(userId, sha256(code));
  return result.changes === 1;
};

const backupCodesLeft = (userId) =>
  db.prepare("SELECT COUNT(*) AS n FROM user_backup_codes WHERE user_id = ? AND used_at IS NULL").get(userId).n;

/** Zustand fuer Kontenliste und eigene Kontoseite. */
const statusOf = (userId) => ({ totp: hasTotp(userId), backup_codes_left: backupCodesLeft(userId) });

/** App und Backup-Codes entfernen: beim naechsten Login neu einrichten. */
const resetFor = (userId) =>
  db.transaction(() => {
    db.prepare("DELETE FROM user_totp WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM user_backup_codes WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM login_challenges WHERE user_id = ?").run(userId);
  })();

/* -------------------------------------------------------------- Methoden */

const METHODS = {
  totp: { label: "Code aus der Authenticator-App" },
  "shared-password": {
    label: "Zusätzliches Sicherheitspasswort (2FA)",
    verify: async (_user, input) => verifyShared(input),
  },
  enroll: { label: "Authenticator-App einrichten" },
};

/** Welche zweite Stufe ein Konto braucht. */
const methodFor = (userId) => (hasTotp(userId) ? "totp" : "shared-password");

/** Kann sich dieses Konto ueberhaupt anmelden? (ohne App braucht es das Sicherheitspasswort) */
const canSignIn = (userId) => hasTotp(userId) || isConfigured();

/* -------------------------------------------------------- Herausforderung */

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
/** Fuer die Einrichtung (App installieren, QR scannen) etwas mehr Zeit. */
const ENROLL_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

/** Nach korrektem Benutzerpasswort: Herausforderung fuer die zweite Stufe. */
const createChallenge = (userId, { remember = false } = {}) => {
  db.prepare("DELETE FROM login_challenges WHERE expires_at < ? OR user_id = ?").run(Date.now(), userId);
  const token = crypto.randomBytes(32).toString("base64url");
  const method = methodFor(userId);
  db.prepare(`
    INSERT INTO login_challenges (token_hash, user_id, method, remember, expires_at) VALUES (?, ?, ?, ?, ?)
  `).run(sha256(token), userId, method, remember ? 1 : 0, Date.now() + CHALLENGE_TTL_MS);
  return { token, method, label: METHODS[method].label, enroll: method === "shared-password", maxAge: CHALLENGE_TTL_MS };
};

const loadChallenge = (token) => {
  if (typeof token !== "string" || token.length > 100) return { key: null, row: null };
  const key = sha256(token);
  const row = db.prepare("SELECT * FROM login_challenges WHERE token_hash = ?").get(key);
  if (row && row.expires_at < Date.now()) {
    db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
    return { key, row: null };
  }
  return { key, row };
};

/** Fehlversuch zaehlen; nach MAX_ATTEMPTS ist die Herausforderung verbraucht. */
const failAttempt = (key, row) => {
  const attempts = row.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) {
    db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
    return { ok: false, restart: true, userId: row.user_id };
  }
  db.prepare("UPDATE login_challenges SET attempts = ? WHERE token_hash = ?").run(attempts, key);
  return { ok: false, userId: row.user_id, remaining: MAX_ATTEMPTS - attempts };
};

/**
 * Prueft die zweite Stufe. Ergebnis:
 *   { ok: true, userId, remember, backupCode? }  - Sitzung darf erstellt werden
 *   { ok: true, enroll: {...}, userId }          - Sicherheitspasswort stimmte,
 *                                                  jetzt App einrichten (noch keine Sitzung)
 *   { ok: false, restart: true, ... }            - Herausforderung ungueltig/verbraucht
 *   { ok: false, userId, remaining }             - falsche Eingabe, erneut versuchen
 */
const verifyChallenge = async (token, input) => {
  const { key, row } = loadChallenge(token);
  if (!row || row.method === "enroll") {
    // Gleiche Rechenzeit wie bei einer echten Pruefung.
    await verifyHash(String(input ?? ""), await dummyHash());
    return { ok: false, restart: !row, wrongStep: Boolean(row), userId: row?.user_id };
  }

  if (row.method === "totp") {
    if (verifyTotp(row.user_id, input)) {
      db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
      return { ok: true, userId: row.user_id, remember: row.remember === 1 };
    }
    if (useBackupCode(row.user_id, input)) {
      db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
      return { ok: true, userId: row.user_id, remember: row.remember === 1, backupCode: true, backupCodesLeft: backupCodesLeft(row.user_id) };
    }
    return failAttempt(key, row);
  }

  // Konto ohne App: Sicherheitspasswort, danach Einrichtung.
  if (await verifyShared(input)) {
    const enroll = beginEnrollment(row.user_id);
    db.prepare("UPDATE login_challenges SET method = 'enroll', attempts = 0, expires_at = ? WHERE token_hash = ?")
      .run(Date.now() + ENROLL_TTL_MS, key);
    return { ok: true, userId: row.user_id, enroll, maxAge: ENROLL_TTL_MS };
  }
  return failAttempt(key, row);
};

/**
 * Einrichtung abschliessen: erster Code aus der App. Ergebnis wie
 * verifyChallenge, bei Erfolg zusaetzlich die Backup-Codes (Klartext, nur
 * dieses eine Mal).
 */
const completeEnrollment = (token, input) => {
  const { key, row } = loadChallenge(token);
  if (!row) return { ok: false, restart: true };
  if (row.method !== "enroll") return { ok: false, wrongStep: true, userId: row.user_id };
  if (!confirmEnrollment(row.user_id, input)) return failAttempt(key, row);
  db.prepare("DELETE FROM login_challenges WHERE token_hash = ?").run(key);
  return { ok: true, userId: row.user_id, remember: row.remember === 1, backupCodes: generateBackupCodes(row.user_id) };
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
  BACKUP_COUNT,
  isConfigured,
  canSignIn,
  setSharedPassword,
  createChallenge,
  verifyChallenge,
  completeEnrollment,
  cancelChallenge,
  initFromEnvironment,
  hasTotp,
  verifyTotp,
  generateBackupCodes,
  backupCodesLeft,
  statusOf,
  resetFor,
  hash,
  verifyHash,
  // fuer Tests
  codeAt,
  currentStep,
  base32Decode,
};
