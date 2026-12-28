/**
 * Benutzer, Rollen und Sitzungen.
 *
 * Ersetzt den frueheren gemeinsamen API-Schluessel. Jede Person der
 * Redaktion hat ein eigenes Konto; Rechte haengen an der Rolle und werden
 * ausschliesslich hier auf dem Server geprueft.
 *
 * Passwoerter: scrypt (in Node eingebaut, von OWASP empfohlen) mit eigenem
 * Salt je Konto. Die Parameter stehen im gespeicherten Hash, damit sie
 * spaeter erhoeht werden koennen, ohne alte Hashes ungueltig zu machen.
 *
 * Sitzungen: zufaelliger 256-Bit-Schluessel im HttpOnly-Cookie. In der
 * Datenbank liegt nur dessen SHA-256 - ein Datenbankleck verraet damit
 * keine gueltigen Sitzungen. Jede Sitzung hat ein eigenes CSRF-Token.
 */
const crypto = require("crypto");
const { promisify } = require("util");
const { db } = require("./db");

const scrypt = promisify(crypto.scrypt);

/* ------------------------------------------------------------------ Rollen */

/**
 * Rechte je Rolle.
 *   editor  pflegt Inhalte
 *   admin   zusaetzlich Redakteurs-Konten
 *   master  Hauptadministrator: alle Konten inkl. Admins, Sicherheit
 * Neue Rechte immer hier eintragen - Pruefungen fragen nur Rechte ab,
 * nie Rollennamen.
 */
const CONTENT = ["content:read", "content:write", "media:write", "settings:write"];
const ROLES = {
  editor: CONTENT,
  admin: [...CONTENT, "users:manage"],
  master: [...CONTENT, "users:manage", "users:manage-admins", "security:manage"],
};

/** Rangfolge: wer darf wen verwalten. */
const RANK = { editor: 1, admin: 2, master: 3 };

const can = (user, permission) => Boolean(user && ROLES[user.role]?.includes(permission));

/* ----------------------------------------------------------------- Schema */

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY,
    username        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    display_name    TEXT    NOT NULL DEFAULT '',
    password_hash   TEXT    NOT NULL,
    role            TEXT    NOT NULL DEFAULT 'editor' CHECK (role IN ('editor', 'admin', 'master')),
    active          INTEGER NOT NULL DEFAULT 1,
    failed_logins   INTEGER NOT NULL DEFAULT 0,
    locked_until    TEXT,
    created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    last_login_at   TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash   TEXT PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    csrf_token   TEXT NOT NULL,
    created_at   INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    expires_at   INTEGER NOT NULL,
    user_agent   TEXT NOT NULL DEFAULT ''
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
`);

/**
 * Bestehende Installationen: die Rolle "master" kam spaeter dazu. SQLite
 * kann CHECK-Bedingungen nicht aendern, die Tabelle wird daher einmalig
 * neu aufgebaut (Daten bleiben erhalten).
 */
{
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()?.sql ?? "";
  if (sql && !sql.includes("'master'")) {
    db.pragma("foreign_keys = OFF");
    db.transaction(() => {
      db.exec(`
        CREATE TABLE users_new (
          id              INTEGER PRIMARY KEY,
          username        TEXT    NOT NULL UNIQUE COLLATE NOCASE,
          display_name    TEXT    NOT NULL DEFAULT '',
          password_hash   TEXT    NOT NULL,
          role            TEXT    NOT NULL DEFAULT 'editor' CHECK (role IN ('editor', 'admin', 'master')),
          active          INTEGER NOT NULL DEFAULT 1,
          failed_logins   INTEGER NOT NULL DEFAULT 0,
          locked_until    TEXT,
          created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
          last_login_at   TEXT
        );
        INSERT INTO users_new SELECT * FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
      `);
    })();
    db.pragma("foreign_keys = ON");
  }
}

/* -------------------------------------------------------------- Passwoerter */

/** scrypt N=2^17, r=8, p=1: OWASP-Empfehlung, rund 128 MB und ~0,3 s je Pruefung. */
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, keylen: 64 };
const maxmem = (params) => 128 * params.N * params.r * 2;

const MIN_PASSWORD_LENGTH = 12;

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`;
  }
  if (password.length > 256) return "Das Passwort ist zu lang (höchstens 256 Zeichen).";
  return null;
};

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, SCRYPT.keylen, {
    N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: maxmem(SCRYPT),
  });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${key.toString("base64")}`;
};

const verifyPassword = async (password, stored) => {
  const [scheme, N, r, p, salt, hash] = String(stored).split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const params = { N: Number(N), r: Number(r), p: Number(p) };
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(String(password).normalize("NFKC"), Buffer.from(salt, "base64"), expected.length, {
    ...params, maxmem: maxmem(params),
  });
  return crypto.timingSafeEqual(actual, expected);
};

/**
 * Hash fuer unbekannte Benutzernamen: auch dann wird eine volle
 * scrypt-Pruefung gerechnet, sonst verraet die Antwortzeit, welche Namen
 * existieren.
 */
let dummyHash = null;
const getDummyHash = async () => (dummyHash ??= await hashPassword(crypto.randomBytes(24).toString("hex")));

/* ---------------------------------------------------------------- Konten */

const USERNAME = /^[a-z0-9._-]{3,40}$/i;

const publicUser = (row) =>
  row && {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    active: row.active === 1,
    last_login_at: row.last_login_at,
  };

const getUser = (id) => db.prepare("SELECT * FROM users WHERE id = ?").get(id);
const getUserByName = (username) => db.prepare("SELECT * FROM users WHERE username = ?").get(username);
const listUsers = () => db.prepare("SELECT * FROM users ORDER BY username").all().map(publicUser);
/** Aktive Konten mit Kontenverwaltung (Admin oder Master). */
const countAdmins = () =>
  db.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('admin', 'master') AND active = 1").get().n;
const countMasters = () =>
  db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'master' AND active = 1").get().n;

/**
 * Darf `actor` ein Konto mit Rolle `targetRole` anlegen bzw. ein Konto
 * `target` aendern? Admins verwalten nur Redakteure, Master alles.
 */
const mayManage = (actor, { targetRole, target } = {}) => {
  if (!can(actor, "users:manage")) return false;
  if (can(actor, "users:manage-admins")) return true;
  const roles = [targetRole, target?.role].filter(Boolean);
  return roles.every((role) => RANK[role] < RANK[actor.role]);
};

const createUser = async ({ username, password, role = "editor", display_name = "" }) => {
  if (!USERNAME.test(String(username || ""))) {
    throw Object.assign(new Error("Benutzername: 3-40 Zeichen, nur Buchstaben, Ziffern, Punkt, Binde- und Unterstrich."), { status: 400 });
  }
  if (!ROLES[role]) throw Object.assign(new Error("Unbekannte Rolle."), { status: 400 });
  const problem = validatePassword(password);
  if (problem) throw Object.assign(new Error(problem), { status: 400 });
  if (getUserByName(username)) throw Object.assign(new Error("Benutzername ist bereits vergeben."), { status: 409 });

  const info = db.prepare(
    "INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)"
  ).run(username, String(display_name).slice(0, 80), await hashPassword(password), role);
  return publicUser(getUser(info.lastInsertRowid));
};

const updateUser = async (id, patch) => {
  const current = getUser(id);
  if (!current) return undefined;
  const role = patch.role ?? current.role;
  const active = patch.active === undefined ? current.active : patch.active ? 1 : 0;
  if (!ROLES[role]) throw Object.assign(new Error("Unbekannte Rolle."), { status: 400 });

  // Den letzten aktiven Master bzw. Admin nicht entmachten - sonst kann
  // niemand mehr Konten verwalten.
  if (current.role === "master" && current.active === 1 && (role !== "master" || !active) && countMasters() <= 1) {
    throw Object.assign(new Error("Der letzte aktive Master-Administrator kann nicht herabgestuft oder deaktiviert werden."), { status: 409 });
  }
  const losesAdmin = RANK[current.role] >= RANK.admin && current.active === 1 && (RANK[role] < RANK.admin || !active);
  if (losesAdmin && countAdmins() <= 1) {
    throw Object.assign(new Error("Der letzte aktive Admin kann nicht herabgestuft oder deaktiviert werden."), { status: 409 });
  }

  let hash = current.password_hash;
  if (patch.password !== undefined) {
    const problem = validatePassword(patch.password);
    if (problem) throw Object.assign(new Error(problem), { status: 400 });
    hash = await hashPassword(patch.password);
  }

  db.prepare(`
    UPDATE users SET display_name = ?, role = ?, active = ?, password_hash = ?,
                     failed_logins = 0, locked_until = NULL
    WHERE id = ?
  `).run(String(patch.display_name ?? current.display_name).slice(0, 80), role, active, hash, id);

  // Rechte oder Passwort geaendert: alle Sitzungen dieses Kontos beenden.
  if (patch.password !== undefined || role !== current.role || !active) revokeSessionsOf(id);
  return publicUser(getUser(id));
};

const deleteUser = (id) => {
  const current = getUser(id);
  if (!current) return false;
  if (current.role === "master" && current.active === 1 && countMasters() <= 1) {
    throw Object.assign(new Error("Der letzte aktive Master-Administrator kann nicht gelöscht werden."), { status: 409 });
  }
  if (RANK[current.role] >= RANK.admin && current.active === 1 && countAdmins() <= 1) {
    throw Object.assign(new Error("Der letzte aktive Admin kann nicht gelöscht werden."), { status: 409 });
  }
  return db.prepare("DELETE FROM users WHERE id = ?").run(id).changes > 0;
};

/* ------------------------------------------------------------- Anmeldung */

/** Sperre je Konto nach wiederholten Fehlversuchen, zusaetzlich zum IP-Limit. */
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;

/**
 * Prueft Benutzername und Passwort. Gibt bei jedem Fehler dieselbe
 * Meldung zurueck - ob ein Konto existiert, bleibt verborgen.
 */
const authenticate = async (username, password) => {
  const generic = { ok: false, message: "Benutzername oder Passwort ist falsch." };
  if (typeof username !== "string" || typeof password !== "string" || password.length > 256) {
    await verifyPassword("x", await getDummyHash());
    return generic;
  }

  const user = getUserByName(username.trim());
  if (!user || user.active !== 1) {
    await verifyPassword(password, await getDummyHash());
    return generic;
  }

  // `account` nur fuer das Sicherheitsprotokoll - nie an den Client.
  const account = { id: user.id, username: user.username };
  if (user.locked_until && Date.parse(user.locked_until) > Date.now()) {
    await verifyPassword(password, await getDummyHash());
    return { ok: false, locked: true, account, message: "Zu viele Fehlversuche. Bitte später erneut versuchen." };
  }

  if (!(await verifyPassword(password, user.password_hash))) {
    const lockedNow = recordFailure(user.id);
    return { ...generic, account, lockedNow };
  }
  return { ok: true, user };
};

/**
 * Fehlversuch zaehlen - beim Passwort wie bei der zweiten Stufe. Nach
 * LOCK_AFTER Fehlversuchen ist das Konto LOCK_MINUTES gesperrt.
 * Liefert true, wenn das Konto durch diesen Fehlversuch gesperrt wurde.
 */
const recordFailure = (userId) => {
  const user = getUser(userId);
  if (!user) return false;
  const failures = user.failed_logins + 1;
  const lockedUntil = failures >= LOCK_AFTER ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
  db.prepare("UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?")
    .run(lockedUntil ? 0 : failures, lockedUntil, user.id);
  return Boolean(lockedUntil);
};

/** Ist das Konto gerade gesperrt (oder deaktiviert)? */
const isLocked = (userId) => {
  const user = getUser(userId);
  return !user || user.active !== 1 || Boolean(user.locked_until && Date.parse(user.locked_until) > Date.now());
};

/** Erst nach BEIDEN Stufen: Zaehler zuruecksetzen, Anmeldung vermerken. */
const recordSuccess = (userId) => {
  db.prepare("UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = ? WHERE id = ?")
    .run(new Date().toISOString(), userId);
};

/* ------------------------------------------------------------- Sitzungen */

const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 h ohne Aktivitaet
const SESSION_MAX_MS = 12 * 60 * 60 * 1000; // hoechstens 12 h
const REMEMBER_MAX_MS = 14 * 24 * 60 * 60 * 1000; // "Angemeldet bleiben": 14 Tage

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

const createSession = (userId, { remember = false, userAgent = "" } = {}) => {
  const token = crypto.randomBytes(32).toString("base64url");
  const csrf = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  const maxAge = remember ? REMEMBER_MAX_MS : SESSION_MAX_MS;
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, csrf_token, created_at, last_seen_at, expires_at, user_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(sha256(token), userId, csrf, now, now, now + maxAge, String(userAgent).slice(0, 200));
  return { token, csrf, maxAge: remember ? maxAge : undefined };
};

/** Sitzung zum Cookie-Wert; abgelaufene oder untaetige werden dabei entfernt. */
const resolveSession = (token) => {
  if (!token || typeof token !== "string" || token.length > 100) return null;
  const hash = sha256(token);
  const row = db.prepare(`
    SELECT s.*, u.username, u.display_name, u.role, u.active
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hash);
  if (!row) return null;

  const now = Date.now();
  const longLived = row.expires_at - row.created_at > SESSION_MAX_MS;
  const idle = !longLived && now - row.last_seen_at > IDLE_TIMEOUT_MS;
  if (row.active !== 1 || now > row.expires_at || idle) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash);
    return null;
  }

  // Nicht bei jedem Request schreiben - einmal pro Minute reicht.
  if (now - row.last_seen_at > 60_000) {
    db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?").run(now, hash);
  }
  return {
    tokenHash: hash,
    csrf: row.csrf_token,
    user: { id: row.user_id, username: row.username, display_name: row.display_name, role: row.role },
  };
};

const destroySession = (tokenHash) => db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
const revokeSessionsOf = (userId) => db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
const purgeExpiredSessions = () => db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());

module.exports = {
  ROLES,
  MIN_PASSWORD_LENGTH,
  RANK,
  can,
  mayManage,
  countMasters,
  authenticate,
  recordFailure,
  recordSuccess,
  isLocked,
  createUser,
  updateUser,
  deleteUser,
  listUsers,
  getUser,
  publicUser,
  countAdmins,
  createSession,
  resolveSession,
  destroySession,
  revokeSessionsOf,
  purgeExpiredSessions,
  hashPassword,
  verifyPassword,
};
