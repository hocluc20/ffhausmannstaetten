/**
 * Sicherheitsprotokoll: Ereignisse, keine Geheimnisse, nur Master liest.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ff-audit-test-"));
process.env.FF_DATA_DIR = TMP;
process.env.FF_DB_FILE = path.join(TMP, "test.sqlite");
process.env.FF_UPLOAD_DIR = path.join(TMP, "uploads");
process.env.FF_LOGIN_LIMIT = "1000";

const auth = require("../src/auth");
const audit = require("../src/audit");
const { db } = require("../src/db");
const app = require("../src/server");
const { PASSWORD, SECOND, ensureSecondFactor, loginAs } = require("./helpers");

let server;
let baseUrl;
const api = (pathname, options = {}) => fetch(`${baseUrl}/api/v1${pathname}`, options);
const post = (pathname, body, headers = {}) =>
  api(pathname, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const events = () => db.prepare("SELECT * FROM security_log ORDER BY id").all();
const lastOf = (event) => events().filter((e) => e.event === event).at(-1);

test.before(async () => {
  await ensureSecondFactor();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  db.close();
  fs.rmSync(TMP, { recursive: true, force: true });
});

test("IP-Adressen werden gekuerzt", () => {
  assert.equal(audit.truncateIp("203.0.113.42"), "203.0.113.0");
  assert.equal(audit.truncateIp("::ffff:198.51.100.7"), "198.51.100.0");
  assert.equal(audit.truncateIp("2001:db8:abcd:12:1:2:3:4"), "2001:db8:abcd::/48");
  assert.equal(audit.truncateIp("2001:db8::1"), "2001:db8::/48");
  assert.equal(audit.truncateIp("kaputt"), "");
});

test("Fehlversuche und Sperre werden protokolliert, ohne Passwort", async () => {
  await auth.createUser({ username: "opfer", password: PASSWORD });
  const tried = "geheimes-falsches-passwort-xyz";
  for (let i = 0; i < 5; i += 1) await post("/auth/login", { username: "opfer", password: tried });
  const failed = events().filter((e) => e.event === "login_failed" && e.username === "opfer");
  assert.equal(failed.length, 5);
  assert.equal(lastOf("account_locked").username, "opfer");
  assert.match(failed[0].ip, /^(127\.0\.0\.0|::\/48|)$/);
  assert.ok(!JSON.stringify(events()).includes(tried), "Passwort nie im Protokoll");
});

test("Unbekannte Benutzernamen landen nicht im Protokoll", async () => {
  await post("/auth/login", { username: "vielleicht-ein-passwort", password: PASSWORD });
  const entry = lastOf("login_failed");
  assert.equal(entry.username, "");
  assert.equal(entry.detail, "unbekanntes Konto");
  assert.ok(!JSON.stringify(events()).includes("vielleicht-ein-passwort"));
});

test("Falsche zweite Stufe, Einrichtung und erfolgreiche Anmeldung", async () => {
  await auth.createUser({ username: "zweite", password: PASSWORD });
  const step1 = await post("/auth/login", { username: "zweite", password: PASSWORD });
  const challenge = step1.headers.getSetCookie().find((c) => c.includes("ffh_2fa=")).split(";")[0];
  await post("/auth/second-factor", { code: "falsches-sicherheitspasswort" }, { Cookie: challenge });
  assert.equal(lastOf("second_factor_failed").username, "zweite");
  await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  assert.equal(lastOf("enroll_started").username, "zweite");
  assert.ok(!JSON.stringify(events()).includes(SECOND));

  await loginAs(baseUrl, "fertig", "editor");
  assert.equal(lastOf("totp_enrolled").username, "fertig");
});

test("Verweigerte Zugriffe und Admin-Aktionen mit wer, was, wann", async () => {
  await api("/users");
  assert.match(lastOf("access_denied").detail, /GET \/api\/v1\/users ohne Anmeldung/);

  const editor = await loginAs(baseUrl, "redakteurin", "editor");
  await api("/users", { headers: editor });
  const denied = lastOf("access_denied");
  assert.equal(denied.username, "redakteurin");
  assert.match(denied.detail, /ohne Recht users:manage/);

  const created = await post("/posts", { title: "Protokolltest", status: "draft" }, editor);
  assert.equal(created.status, 201);
  const action = lastOf("admin_action");
  assert.equal(action.username, "redakteurin");
  assert.match(action.detail, /^POST \/api\/v1\/posts -> 201$/);
  assert.match(action.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.ok(!JSON.stringify(events()).includes("Protokolltest"), "keine Inhalte im Protokoll");
});

test("CSRF-Abwehr wird protokolliert", async () => {
  const editor = await loginAs(baseUrl, "csrf.konto", "editor");
  await post("/posts", { title: "x" }, { Cookie: editor.Cookie });
  assert.equal(lastOf("csrf_rejected").username, "csrf.konto");
});

test("Nur der Master liest das Protokoll; Geheimnisse und Tokens fehlen", async () => {
  const admin = await loginAs(baseUrl, "admin.log", "admin");
  assert.equal((await api("/security/log", { headers: admin })).status, 403);
  assert.equal((await api("/security/log")).status, 401);

  const master = await loginAs(baseUrl, "master.log", "master");
  const response = await api("/security/log?limit=500", { headers: master });
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.ok(JSON.parse(text).length > 5);
  const token = master.Cookie.split("=")[1];
  assert.ok(!text.includes(token) && !text.includes(master["X-CSRF-Token"]), "keine Tokens");
  assert.ok(!text.includes(PASSWORD) && !text.includes(SECOND), "keine Passwörter");
});

test("Eintraege aelter als 90 Tage werden entfernt", () => {
  db.prepare("INSERT INTO security_log (at, event) VALUES ('2000-01-01T00:00:00Z', 'uralt')").run();
  // Aufraeumen laeuft regelmaessig beim Schreiben - hier gezielt auslösen.
  for (let i = 0; i < 201; i += 1) audit.log("fuellung");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM security_log WHERE event = 'uralt'").get().n, 0);
});
