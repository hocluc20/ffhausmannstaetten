/**
 * Zweite Anmeldestufe (zusaetzliches Sicherheitspasswort).
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ff-2fa-test-"));
process.env.FF_DATA_DIR = TMP;
process.env.FF_DB_FILE = path.join(TMP, "test.sqlite");
process.env.FF_UPLOAD_DIR = path.join(TMP, "uploads");
process.env.FF_LOGIN_LIMIT = "100";

const auth = require("../src/auth");
const secondFactor = require("../src/second-factor");
const app = require("../src/server");
const { PASSWORD, SECOND, loginAs, totpNow } = require("./helpers");

let server;
let baseUrl;
const api = (pathname, options = {}) => fetch(`${baseUrl}/api/v1${pathname}`, options);
const post = (pathname, body, headers = {}) =>
  api(pathname, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const cookieOf = (response, name) => response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.split(";")[0];

/** Stufe 1 durchlaufen, Herausforderungs-Cookie zurueckgeben. */
const stepOne = async (username, label = "Zusätzliches Sicherheitspasswort (2FA)") => {
  const response = await post("/auth/login", { username, password: PASSWORD });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.step, "second-factor");
  assert.equal(body.label, label);
  return { response, body, challenge: cookieOf(response, "ffh_2fa") };
};

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  require("../src/db").db.close();
  fs.rmSync(TMP, { recursive: true, force: true });
});

test("Ohne eingerichtete zweite Stufe ist keine Anmeldung moeglich", async () => {
  await auth.createUser({ username: "frueh", password: PASSWORD });
  const response = await post("/auth/login", { username: "frueh", password: PASSWORD });
  assert.equal(response.status, 503);
  assert.ok(!cookieOf(response, "ffh_session")?.split("=")[1]);
});

test("Sicherheitspasswort liegt nur als Argon2id-Hash vor", async () => {
  await secondFactor.setSharedPassword(SECOND);
  const row = require("../src/db").db.prepare("SELECT secret FROM auth_second_factor").get();
  assert.match(row.secret, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  assert.ok(!row.secret.includes(SECOND));
});

test("Stufe 1 allein erzeugt keine Sitzung und oeffnet nichts", async () => {
  await auth.createUser({ username: "halb", password: PASSWORD });
  const { response, body, challenge } = await stepOne("halb");
  // Stufe 1 loescht hoechstens ein altes Sitzungscookie, setzt aber keins.
  assert.ok(!cookieOf(response, "ffh_session")?.split("=")[1], "noch keine Sitzung");
  assert.equal(body.csrf, undefined);
  assert.ok(!JSON.stringify(body).includes(SECOND), "Passwort nie in der Antwort");

  // Das Zwischen-Cookie oeffnet keine geschuetzten Funktionen.
  assert.equal((await api("/auth/session", { headers: { Cookie: challenge } })).status, 401);
  assert.equal((await api("/media", { headers: { Cookie: challenge } })).status, 401);
  const write = await post("/posts", { title: "x" }, { Cookie: challenge });
  assert.equal(write.status, 401);
});

test("Erst die vollstaendige zweite Stufe (inkl. App-Einrichtung) erzeugt die Sitzung", async () => {
  await auth.createUser({ username: "voll", password: PASSWORD });
  const { challenge } = await stepOne("voll");
  const enroll = await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  assert.equal(enroll.status, 200);
  const data = await enroll.json();
  assert.equal(data.step, "enroll");
  assert.ok(!cookieOf(enroll, "ffh_session")?.split("=")[1], "Sicherheitspasswort allein: noch keine Sitzung");

  const response = await post("/auth/enroll", { code: totpNow(data.secret) }, { Cookie: challenge });
  assert.equal(response.status, 200);
  const session = cookieOf(response, "ffh_session");
  assert.ok(session);
  assert.equal((await api("/auth/session", { headers: { Cookie: session } })).status, 200);

  // Herausforderung ist verbraucht - kein zweites Mal verwendbar.
  const again = await post("/auth/enroll", { code: totpNow(data.secret) }, { Cookie: challenge });
  assert.equal(again.status, 401);
});

test("Falsche zweite Stufe: kein Zugriff, nach 5 Versuchen Neustart", async () => {
  await auth.createUser({ username: "rater", password: PASSWORD });
  const { challenge } = await stepOne("rater");
  for (let i = 0; i < 4; i += 1) {
    const wrong = await post("/auth/second-factor", { code: `falsch-${i}-falsch` }, { Cookie: challenge });
    assert.equal(wrong.status, 401);
    assert.ok(!cookieOf(wrong, "ffh_session")?.split("=")[1]);
  }
  const fifth = await post("/auth/second-factor", { code: "nochmal-falsch-x" }, { Cookie: challenge });
  assert.equal((await fifth.json()).data.restart, true);
  // Auch das richtige Passwort hilft mit der verbrauchten Herausforderung nicht mehr.
  const late = await post("/auth/second-factor", { code: SECOND }, { Cookie: challenge });
  assert.equal(late.status, 401);
});

test("Fehlversuche der zweiten Stufe sperren das Konto", async () => {
  await auth.createUser({ username: "gesperrt", password: PASSWORD });
  const { challenge } = await stepOne("gesperrt");
  for (let i = 0; i < 5; i += 1) await post("/auth/second-factor", { code: `falsch-${i}-falsch` }, { Cookie: challenge });
  const locked = await post("/auth/login", { username: "gesperrt", password: PASSWORD });
  assert.equal(locked.status, 429);
});

test("Ohne Herausforderung (direkter Aufruf der Stufe 2) gibt es nichts", async () => {
  const response = await post("/auth/second-factor", { code: SECOND });
  assert.equal(response.status, 401);
  assert.ok(!cookieOf(response, "ffh_session")?.split("=")[1]);
});

test("Nach dem Abmelden ist wieder die vollstaendige Anmeldung noetig", async () => {
  const headers = await loginAs(baseUrl, "wieder");
  await api("/auth/logout", { method: "POST", headers });
  assert.equal((await api("/auth/session", { headers })).status, 401);
  const { body } = await stepOne("wieder", "Code aus der Authenticator-App");
  assert.equal(body.step, "second-factor", "Stufe 1 fuehrt erneut zur zweiten Stufe");
});

test("Nur der Master aendert das Sicherheitspasswort, mit dem bisherigen als Bestaetigung", async () => {
  const admin = await loginAs(baseUrl, "admin.2fa", "admin");
  const master = await loginAs(baseUrl, "master.2fa", "master");
  const put = (headers, body) =>
    api("/security/second-factor", { method: "PUT", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

  assert.equal((await put(admin, { current: SECOND, next: "neues-sicheres-passwort" })).status, 403);
  assert.equal((await put(master, { current: "falsch-falsch-falsch", next: "neues-sicheres-passwort" })).status, 403);
  assert.equal((await put(master, { current: SECOND, next: "neues-sicheres-passwort" })).status, 200);
  assert.equal(await secondFactor.METHODS["shared-password"].verify({}, "neues-sicheres-passwort"), true);
  await secondFactor.setSharedPassword(SECOND);
});

test("FF_2FA_PASSWORD wird beim Start gehasht uebernommen und aus der Umgebung entfernt", async () => {
  process.env.FF_2FA_PASSWORD = "aus-der-umgebung-1234";
  assert.equal(await secondFactor.initFromEnvironment(), true);
  assert.equal(process.env.FF_2FA_PASSWORD, undefined);
  assert.equal(await secondFactor.METHODS["shared-password"].verify({}, "aus-der-umgebung-1234"), true);
  await secondFactor.setSharedPassword(SECOND);
});
