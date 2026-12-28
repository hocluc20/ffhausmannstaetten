/**
 * Sicherheitsprotokoll.
 *
 * Haelt verdaechtige Aktivitaet und Aenderungen der Redaktion fest: wer,
 * was, wann, von wo. Bewusst sparsam (Datenschutzerklaerung):
 *   - IP-Adressen nur gekuerzt (IPv4 ohne letzten Block, IPv6 nur /48) -
 *     reicht, um Angriffswellen zu erkennen, identifiziert aber niemanden.
 *   - Nie Passwoerter, Codes, Tokens, Cookies oder Inhalte.
 *   - Benutzernamen nur, wenn das Konto existiert (ein falsch eingetippter
 *     Name koennte sonst ein Passwort sein).
 *   - Eintraege werden nach 90 Tagen geloescht.
 * Lesen darf nur der Master (Redaktion -> Konten -> Sicherheitsprotokoll).
 */
const net = require("net");
const { db } = require("./db");

db.exec(`
  CREATE TABLE IF NOT EXISTS security_log (
    id       INTEGER PRIMARY KEY,
    at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    event    TEXT    NOT NULL,
    user_id  INTEGER,
    username TEXT    NOT NULL DEFAULT '',
    ip       TEXT    NOT NULL DEFAULT '',
    detail   TEXT    NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_security_log_at ON security_log(at);
`);

const RETENTION_DAYS = 90;

/** Gekuerzte IP: 203.0.113.42 -> 203.0.113.0, 2001:db8:1:2::5 -> 2001:db8:1::/48 */
const truncateIp = (raw) => {
  let ip = String(raw || "");
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (net.isIPv4(ip)) return ip.replace(/\.\d+$/, ".0");
  if (net.isIPv6(ip)) {
    const [head] = ip.split("::");
    const groups = head.split(":").filter(Boolean);
    return `${groups.slice(0, 3).join(":")}::/48`;
  }
  return "";
};

/** Nur kurze, unkritische Zusatzangaben - ohne Werte aus der Anfrage. */
const cleanDetail = (detail) => String(detail ?? "").replace(/[\r\n\t]/g, " ").slice(0, 200);

const insert = db.prepare(
  "INSERT INTO security_log (event, user_id, username, ip, detail) VALUES (@event, @user_id, @username, @ip, @detail)",
);
const purge = db.prepare(`DELETE FROM security_log WHERE at < strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-${RETENTION_DAYS} days')`);

let writes = 0;

/**
 * Ereignis festhalten. `user` ist ein Konto ({ id, username }) oder null.
 * Fehler beim Protokollieren duerfen die eigentliche Anfrage nie stoeren.
 */
const log = (event, { req, user, detail } = {}) => {
  try {
    insert.run({
      event,
      user_id: user?.id ?? null,
      username: String(user?.username ?? "").slice(0, 40),
      ip: truncateIp(req?.ip ?? req?.socket?.remoteAddress),
      detail: cleanDetail(detail),
    });
    writes += 1;
    if (writes % 200 === 1) purge.run();
  } catch (error) {
    console.error(`Sicherheitsprotokoll nicht geschrieben: ${error.message}`);
  }
};

/** Neueste Eintraege zuerst. */
const recent = ({ limit = 200, before } = {}) => {
  const n = Math.min(Math.max(Number.parseInt(limit, 10) || 200, 1), 500);
  const cursor = Number.parseInt(before, 10);
  return Number.isFinite(cursor)
    ? db.prepare("SELECT * FROM security_log WHERE id < ? ORDER BY id DESC LIMIT ?").all(cursor, n)
    : db.prepare("SELECT * FROM security_log ORDER BY id DESC LIMIT ?").all(n);
};

/**
 * Aenderungen der Redaktion protokollieren: jede schreibende Anfrage mit
 * Sitzung, mit Methode, Pfad (ohne Abfrageparameter) und Ergebnis.
 */
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);
const adminActions = (req, res, next) => {
  if (SAFE.has(req.method) || !req.session) return next();
  const user = req.session.user;
  const route = `${req.method} ${req.baseUrl}${req.path}`.slice(0, 160);
  res.on("finish", () => log(res.statusCode < 400 ? "admin_action" : "admin_action_failed", { req, user, detail: `${route} -> ${res.statusCode}` }));
  return next();
};

module.exports = { log, recent, truncateIp, adminActions, RETENTION_DAYS };
