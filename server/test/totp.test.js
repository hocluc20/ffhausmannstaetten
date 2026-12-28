/**
 * Authenticator-App (TOTP), Backup-Codes und Uebergang bestehender Konten.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ff-totp-test-"));
process.env.FF_DATA_DIR = TMP;
process.env.FF_DB_FILE = path.join(TMP, "test.sqlite");
process.env.FF_UPLOAD_DIR = path.join(TMP, "uploads");
process.env.FF_LOGIN_LIMIT = "1000";

const auth = require("../src/auth");
const secondFactor = require("../src/second-factor");
const { db } = require("../src/db");
const app = require("../src/server");
const { PASSWORD, SECOND, ensureSecondFactor, loginAs, totpNow } = require("./helpers");

let server;
let baseUrl;
const api = (pathname, options = {}) => fetch(`${baseUrl}/api/v1${pathname}`, options);
const post = (pathname, body, headers = {}) =>
  api(pathname, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const cookieOf = (response, name) => response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.split(";")[0];
const idOf = (username) => db.prepare("SELECT id FROM users WHERE username = ?").get(username).id;

/** Stufe 1: Benutzerpasswort; liefert Antwort und Herausforderungs-Cookie. */
const stepOne = async (username) => {
  const response = await post("/auth/login", { username, password: PASSWORD });
  assert.equal(response.status, 200);
  return { body: await response.json(), challenge: cookieOf(response, "ffh_2fa") };
};

/**
 * Nur fuer Tests: ein frischer Code fuer dasselbe Zeitfenster. Ohne das
 * wuerde der Wiederverwendungsschutz einen zweiten Login innerhalb von
 * 30 Sekunden (zu Recht) ablehnen.
 */
const freshCode = (username, secret) => {
  db.prepare("UPDATE user_totp SET last_step = 0 WHERE user_id = ?").run(idOf(username));
  return totpNow(secret);
};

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

test("TOTP entspricht RFC 6238 (Testvektor SHA-1)", () => {
  // Geheimnis "12345678901234567890" (ASCII), T = 59 s -> Zeitschritt 1 -> 94287082 (8 Stellen)
  assert.equal(secondFactor.codeAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1), "287082");
  // T = 1111111109 s -> 07081804
  assert.equal(secondFactor.codeAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", Math.floor(1111111109 / 30)), "081804");
});

test("Bestehende Sitzung eines Kontos ohne App gilt nach dem Update nicht mehr", async () => {
  await auth.createUser({ username: "bestand", password: PASSWORD, role: "admin" });
  // Sitzung wie vor dem Update: ohne eingerichtete App.
  const old = auth.createSession(idOf("bestand"));
  const cookie = `ffh_session=${old.token}`;
  const response = await api("/auth/session", { headers: { Cookie: cookie } });
  assert.equal(response.status, 401);
  assert.equal((await api("/users", { headers: { Cookie: cookie } })).status, 401);
  // ... und ist aus der Datenbank entfernt.
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(idOf("bestand")).n, 0);
});

test("Bestandskonto: Login bleibt gleich, die App-Einrichtung ist Pflicht", async () => {
  // Konto und Passwort bleiben unveraendert gueltig.
  const { body, challenge } = await stepOne("bestand");
  assert.equal(body.enroll, true);
  assert.equal(body.method, "shared-password");

  // Ohne Sicherheitspasswort keine Einrichtung (Benutzerpasswort allein reicht nicht).
  const wrong = await post("/auth/second-factor", { code: "falsches-passwort-123" }, { Cookie: challenge });
  assert.equal(wrong.status, 401);

  const step2 = await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  const enroll = await step2.json();
  assert.equal(enroll.step, "enroll");
  assert.match(enroll.otpauth, /^otpauth:\/\/totp\/FF%20Hausmannst%C3%A4tten%3Abestand\?secret=[A-Z2-7]+&issuer=/);
  assert.match(enroll.qr, /^data:image\/svg\+xml;base64,/);
  assert.equal(step2.headers.get("cache-control"), "no-store");

  // Waehrend der Einrichtung: kein Zugriff, keine Abkuerzung ueber Stufe 2.
  assert.equal((await api("/auth/session", { headers: { Cookie: challenge } })).status, 401);
  assert.equal((await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge })).status, 409);
  assert.equal((await post("/auth/enroll", { code: "123456" }, { Cookie: challenge })).status, 401);

  const done = await post("/auth/enroll", { code: totpNow(enroll.secret) }, { Cookie: challenge });
  assert.equal(done.status, 200);
  const result = await done.json();
  assert.equal(result.backup_codes.length, 10);
  for (const code of result.backup_codes) assert.match(code, /^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);
  assert.deepEqual(result.second_factor, { totp: true, backup_codes_left: 10 });
  assert.ok(cookieOf(done, "ffh_session"));

  // Backup-Codes nur gehasht gespeichert.
  const stored = db.prepare("SELECT code_hash FROM user_backup_codes WHERE user_id = ?").all(idOf("bestand")).map((r) => r.code_hash);
  assert.equal(stored.length, 10);
  for (const code of result.backup_codes) {
    assert.ok(!stored.includes(code) && !stored.includes(code.replace(/-/g, "")), "kein Klartext in der Datenbank");
  }
});

test("Konto mit App: Sicherheitspasswort reicht nicht mehr, nur der App-Code", async () => {
  const { secret } = await loginAs(baseUrl, "mitapp", "editor");
  const { body, challenge } = await stepOne("mitapp");
  assert.equal(body.method, "totp");
  assert.equal(body.enroll, false);

  const shared = await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  assert.equal(shared.status, 401, "das gemeinsame Sicherheitspasswort ersetzt die App nicht");
  const old = await post("/auth/second-factor", { code: totpNow(secret, -3) }, { Cookie: challenge });
  assert.equal(old.status, 401, "Code von vor 90 Sekunden gilt nicht");

  const ok = await post("/auth/second-factor", { code: freshCode("mitapp", secret) }, { Cookie: challenge });
  assert.equal(ok.status, 200);
  assert.ok(cookieOf(ok, "ffh_session"));
});

test("Derselbe App-Code funktioniert nur einmal", async () => {
  const { secret } = await loginAs(baseUrl, "replay", "editor");
  const code = freshCode("replay", secret);
  const first = await stepOne("replay");
  assert.equal((await post("/auth/second-factor", { code }, { Cookie: first.challenge })).status, 200);
  const second = await stepOne("replay");
  assert.equal((await post("/auth/second-factor", { code }, { Cookie: second.challenge })).status, 401);
});

test("Backup-Code: genau einmal verwendbar, Schreibweise egal", async () => {
  await auth.createUser({ username: "handyweg", password: PASSWORD });
  const { challenge } = await stepOne("handyweg");
  const { secret } = await (await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge })).json();
  const { backup_codes: codes } = await (await post("/auth/enroll", { code: totpNow(secret) }, { Cookie: challenge })).json();

  const first = await stepOne("handyweg");
  const used = await post("/auth/second-factor", { code: ` ${codes[0].toLowerCase().replace(/-/g, " ")} ` }, { Cookie: first.challenge });
  assert.equal(used.status, 200);
  const body = await used.json();
  assert.equal(body.backup_code_used, true);
  assert.equal(body.second_factor.backup_codes_left, 9);

  const again = await stepOne("handyweg");
  assert.equal((await post("/auth/second-factor", { code: codes[0] }, { Cookie: again.challenge })).status, 401);
});

test("Neue Backup-Codes nur mit gueltigem App-Code; die alten werden ungueltig", async () => {
  const session = await loginAs(baseUrl, "erneuern", "editor");
  const headers = { Cookie: session.Cookie, "X-CSRF-Token": session["X-CSRF-Token"] };
  assert.equal((await post("/auth/backup-codes", { code: "000000" }, headers)).status, 403);
  const before = db.prepare("SELECT code_hash FROM user_backup_codes WHERE user_id = ?").all(idOf("erneuern"));
  const ok = await post("/auth/backup-codes", { code: freshCode("erneuern", session.secret) }, headers);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).backup_codes.length, 10);
  const after = db.prepare("SELECT code_hash FROM user_backup_codes WHERE user_id = ?").all(idOf("erneuern"));
  assert.ok(before.every((row) => !after.some((other) => other.code_hash === row.code_hash)));
  // Ohne Sitzung gar nicht
  assert.equal((await post("/auth/backup-codes", { code: "000000" })).status, 401);
});

test("Ohne Herausforderung keine Einrichtung; geratene Codes beenden die Einrichtung", async () => {
  assert.equal((await post("/auth/enroll", { code: "123456" })).status, 401);

  await auth.createUser({ username: "rate.app", password: PASSWORD });
  const { challenge } = await stepOne("rate.app");
  await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  for (let i = 0; i < 4; i += 1) {
    assert.equal((await post("/auth/enroll", { code: String(100000 + i) }, { Cookie: challenge })).status, 401);
  }
  const fifth = await post("/auth/enroll", { code: "999999" }, { Cookie: challenge });
  assert.equal((await fifth.json()).data.restart, true);
  assert.equal(secondFactor.hasTotp(idOf("rate.app")), false, "nichts eingerichtet");
});

test("Falsche App-Codes sperren das Konto", async () => {
  await loginAs(baseUrl, "sperre.app", "editor");
  const { challenge } = await stepOne("sperre.app");
  for (let i = 0; i < 5; i += 1) await post("/auth/second-factor", { code: String(200000 + i) }, { Cookie: challenge });
  assert.equal((await post("/auth/login", { username: "sperre.app", password: PASSWORD })).status, 429);
});

test("App zuruecksetzen: nur mit Kontenrecht und Rangfolge; danach Neueinrichtung", async () => {
  const editor = await loginAs(baseUrl, "red.reset", "editor");
  const admin = await loginAs(baseUrl, "adm.reset", "admin");
  const master = await loginAs(baseUrl, "mst.reset", "master");
  const resetAs = (who, target) => post(`/users/${idOf(target)}/second-factor/reset`, {}, { Cookie: who.Cookie, "X-CSRF-Token": who["X-CSRF-Token"] });

  assert.equal((await resetAs(editor, "adm.reset")).status, 403, "Redaktion darf nicht");
  assert.equal((await resetAs(admin, "mst.reset")).status, 403, "Admin darf keinen Master");
  assert.equal((await post(`/users/${idOf("red.reset")}/second-factor/reset`, {})).status, 401, "ohne Anmeldung nicht");

  assert.equal((await resetAs(master, "red.reset")).status, 200);
  assert.equal((await api("/auth/session", { headers: { Cookie: editor.Cookie } })).status, 401, "Sitzungen beendet");
  const { body } = await stepOne("red.reset");
  assert.equal(body.enroll, true, "beim naechsten Login neu einrichten");
});

test("Kontenliste zeigt den App-Status, aber keine Geheimnisse", async () => {
  const master = await loginAs(baseUrl, "mst.liste", "master");
  const response = await api("/users", { headers: { Cookie: master.Cookie } });
  const text = await response.text();
  const list = JSON.parse(text);
  const self = list.find((u) => u.username === "mst.liste");
  assert.deepEqual(self.second_factor, { totp: true, backup_codes_left: 10 });
  assert.ok(!text.includes(master.secret.replace(/\s/g, "")), "TOTP-Geheimnis nie in Antworten");
  assert.ok(!/password_hash|code_hash|secret/.test(text));
});
