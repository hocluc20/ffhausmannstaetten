/**
 * Sicherheitstests: jede Schutzmassnahme aus SECURITY.md wird hier gezielt
 * angegriffen. Laeuft auf einer eigenen Datenbank im Temp-Verzeichnis.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ff-security-test-"));
process.env.FF_DATA_DIR = TMP;
process.env.FF_DB_FILE = path.join(TMP, "test.sqlite");
process.env.FF_UPLOAD_DIR = path.join(TMP, "uploads");
process.env.FF_LOGIN_LIMIT = "12";
process.env.FF_CORS_ORIGIN = "https://ff-hausmannstaetten.example";

const auth = require("../src/auth");
const repo = require("../src/repository");
const app = require("../src/server");
const { PASSWORD, SECOND, loginAs, testImage, totpNow } = require("./helpers");

let server;
let baseUrl;
let EDITOR;
let ADMIN;

const api = (pathname, options = {}) => fetch(`${baseUrl}/api/v1${pathname}`, options);
const json = (method, body, headers = {}) => ({
  method,
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const upload = (buffer, headers = {}) =>
  api("/media", { method: "POST", headers: { "Content-Type": "image/jpeg", ...EDITOR, ...headers }, body: buffer });

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  EDITOR = await loginAs(baseUrl, "redakteur", "editor");
  ADMIN = await loginAs(baseUrl, "chefin", "admin");
});

test.after(() => {
  server.close();
  require("../src/db").db.close();
  fs.rmSync(TMP, { recursive: true, force: true });
});

/* ------------------------------------------------------------- Anmeldung */

test("Passwoerter liegen nur als scrypt-Hash vor", async () => {
  const row = require("../src/db").db.prepare("SELECT password_hash FROM users WHERE username = 'redakteur'").get();
  assert.match(row.password_hash, /^scrypt\$131072\$8\$1\$/);
  assert.ok(!row.password_hash.includes(PASSWORD));
  assert.equal(await auth.verifyPassword(PASSWORD, row.password_hash), true);
  assert.equal(await auth.verifyPassword("falsch", row.password_hash), false);
});

test("Falsches Passwort und unbekannter Name liefern dieselbe Meldung", async () => {
  const wrong = await api("/auth/login", json("POST", { username: "redakteur", password: "falschfalschfalsch" }));
  const unknown = await api("/auth/login", json("POST", { username: "niemand", password: "falschfalschfalsch" }));
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal((await wrong.json()).message, (await unknown.json()).message);
});

test("Konto wird nach 5 Fehlversuchen gesperrt - auch fuer das richtige Passwort", async () => {
  await auth.createUser({ username: "opfer", password: PASSWORD });
  for (let i = 0; i < 5; i += 1) {
    await api("/auth/login", json("POST", { username: "opfer", password: `falsch-${i}-xxxxxxx` }));
  }
  const locked = await api("/auth/login", json("POST", { username: "opfer", password: PASSWORD }));
  assert.equal(locked.status, 429);
});

test("Sitzungscookie ist HttpOnly und SameSite=Strict, das Token nur gehasht gespeichert", async () => {
  await auth.createUser({ username: "keks", password: PASSWORD });
  const step1 = await api("/auth/login", json("POST", { username: "keks", password: PASSWORD }));
  const challenge = step1.headers.getSetCookie().find((c) => c.includes("ffh_2fa="));
  assert.match(challenge, /HttpOnly/);
  assert.match(challenge, /SameSite=Strict/);
  const enroll = await api("/auth/second-factor", json("POST", { code: SECOND }, { Cookie: challenge.split(";")[0] }));
  const { secret } = await enroll.json();
  const response = await api("/auth/enroll", json("POST", { code: totpNow(secret) }, { Cookie: challenge.split(";")[0] }));
  const cookie = response.headers.getSetCookie().find((c) => c.includes("ffh_session="));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\//);

  const token = decodeURIComponent(cookie.split(";")[0].split("=")[1]);
  const stored = require("../src/db").db.prepare("SELECT token_hash FROM sessions").all().map((r) => r.token_hash);
  assert.ok(!stored.includes(token), "Klartext-Token darf nicht in der Datenbank stehen");
});

test("Abmelden beendet die Sitzung serverseitig", async () => {
  const session = await loginAs(baseUrl, "kurzzeit");
  assert.equal((await api("/auth/session", { headers: session })).status, 200);
  await api("/auth/logout", { method: "POST", headers: session });
  assert.equal((await api("/auth/session", { headers: session })).status, 401);
});

test("Passwortaenderung beendet alle Sitzungen des Kontos", async () => {
  const session = await loginAs(baseUrl, "wechsel");
  const user = auth.listUsers().find((u) => u.username === "wechsel");
  await auth.updateUser(user.id, { password: "ein-ganz-neues-passwort" });
  assert.equal((await api("/auth/session", { headers: session })).status, 401);
});

/* ------------------------------------------------------------------ CSRF */

test("Schreiben mit Sitzung, aber ohne CSRF-Token wird abgewiesen", async () => {
  const response = await api("/posts", json("POST", { title: "CSRF" }, { Cookie: EDITOR.Cookie }));
  assert.equal(response.status, 403);
});

test("Schreiben von fremder Herkunft wird abgewiesen, auch mit Token", async () => {
  const response = await api("/posts", json("POST", { title: "CSRF" }, { ...EDITOR, Origin: "https://boese.example" }));
  assert.equal(response.status, 403);
});

test("Login-CSRF: Anmeldung von fremder Herkunft wird abgelehnt", async () => {
  const foreign = await api("/auth/login", json("POST", { username: "x", password: "y" }, { Origin: "https://boese.example" }));
  assert.equal(foreign.status, 403);
  const own = await api("/auth/login", json("POST", { username: "x", password: "y" }, { Origin: baseUrl }));
  assert.equal(own.status, 401);
});

/* ---------------------------------------------------------------- Rechte */

test("Redakteur darf keine Konten verwalten, Admin schon", async () => {
  assert.equal((await api("/users", { headers: EDITOR })).status, 403);
  const created = await api("/users", json("POST", { username: "neu.konto", password: "langes-sicheres-passwort", role: "editor" }, ADMIN));
  assert.equal(created.status, 201);
  const body = await created.json();
  assert.equal(body.password_hash, undefined, "Hash darf nie ausgeliefert werden");
});

test("Zu kurze Passwoerter werden abgelehnt", async () => {
  const response = await api("/users", json("POST", { username: "kurz", password: "kurz" }, ADMIN));
  assert.equal(response.status, 400);
});

test("Ein Admin kann Admin-Konten (auch das eigene) nicht umstufen", async () => {
  const admin = auth.listUsers().find((u) => u.username === "chefin");
  const response = await api(`/users/${admin.id}`, json("PATCH", { role: "editor" }, ADMIN));
  assert.equal(response.status, 403);
});

test("Mediathek und inaktive Daten sind ohne Anmeldung nicht abrufbar", async () => {
  assert.equal((await api("/media")).status, 401);
  assert.equal((await api("/media-folders")).status, 401);
  assert.equal((await api("/users")).status, 401);
});

/* -------------------------------------------------------- Eingaben / XSS */

test("Skripte und Event-Handler im Beitragstext werden entfernt", async () => {
  const response = await api("/posts", json("POST", {
    title: "XSS-Versuch",
    content: '<p onclick="alert(1)">Text</p><script>alert(1)</script><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">Link</a>',
  }, EDITOR));
  assert.equal(response.status, 201);
  const html = (await response.json()).content.rendered;
  assert.ok(!/script|onclick|onerror|javascript:/i.test(html), html);
  assert.match(html, /<p>Text<\/p>/);
});

test("Ueberlange oder falsch typisierte Eingaben werden mit 400 abgewiesen", async () => {
  assert.equal((await api("/posts", json("POST", { title: "x".repeat(500) }, EDITOR))).status, 400);
  assert.equal((await api("/posts", json("POST", { title: "ok", categories: "1; DROP TABLE posts" }, EDITOR))).status, 400);
  assert.equal((await api("/vehicles", json("POST", { short: "X", photos: [{ url: "javascript:alert(1)" }] }, EDITOR))).status, 400);
});

test("SQL-Sonderzeichen in Suche und Parametern richten keinen Schaden an", async () => {
  const response = await fetch(`${baseUrl}/wp-json/wp/v2/posts?search=${encodeURIComponent("' OR 1=1 --")}&categories=1)%20OR%20(1`);
  assert.equal(response.status, 200);
  assert.ok(repo.listPosts({ perPage: 1 }).total >= 0, "Tabelle besteht weiter");
});

/* ---------------------------------------------------------------- Upload */

test("Uploads ohne Anmeldung werden abgewiesen", async () => {
  const response = await api("/media", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: await testImage() });
  assert.equal(response.status, 401);
});

test("HTML, das sich als Bild ausgibt, wird abgelehnt", async () => {
  const response = await upload(Buffer.from("<html><script>alert(1)</script></html>".padEnd(200, " ")), {
    "Content-Type": "image/png",
    "X-Filename": "bild.png",
  });
  assert.equal(response.status, 415);
});

test("Korrupte Bilddatei mit gueltiger Signatur wird abgelehnt", async () => {
  const fake = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(200, 7)]);
  assert.equal((await upload(fake, { "Content-Type": "image/png" })).status, 415);
});

test("Ueberdimensionierte Bilder werden abgelehnt", async () => {
  const huge = await sharp({ create: { width: 13_000, height: 10, channels: 3, background: "#fff" } }).png().toBuffer();
  assert.equal((await upload(huge, { "Content-Type": "image/png" })).status, 413);
});

test("Metadaten (z. B. GPS) werden entfernt, Dateinamen vergibt der Server", async () => {
  const withExif = await sharp(await testImage("jpeg", { width: 800, height: 600 }))
    .withExif({ IFD0: { Copyright: "Geheim", Artist: "Kamera" } })
    .jpeg()
    .toBuffer();
  assert.ok((await sharp(withExif).metadata()).exif, "Testbild muss EXIF haben");

  const response = await upload(withExif, { "X-Filename": encodeURIComponent("../../etc/passwd.jpg") });
  assert.equal(response.status, 201);
  const media = await response.json();
  assert.match(media.source_url, /\/uploads\/[a-f0-9]{24}\/800\.jpg$/);

  for (const variant of ["800.jpg", "800.webp", "800.avif"]) {
    const url = media.source_url.replace("800.jpg", variant);
    const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.exif, undefined, `${variant} darf kein EXIF enthalten`);
  }
});

test("Fahrzeugfotos behalten Transparenz und verlieren den leeren Rand", async () => {
  const framed = await sharp({ create: { width: 1000, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await testImage("png", { width: 600, height: 300 }), top: 100, left: 200 }])
    .png()
    .toBuffer();
  const response = await upload(framed, { "Content-Type": "image/png", "X-Folder": "Fahrzeuge" });
  assert.equal(response.status, 201);
  const media = await response.json();
  assert.equal(media.mime_type, "image/png");
  assert.equal(media.media_details.width, 600, "transparenter Rand abgeschnitten");
  assert.equal(media.media_details.height, 300);
});

/* --------------------------------------------------------- Konfiguration */

test("Sicherheitsheader sind gesetzt", async () => {
  const response = await fetch(`${baseUrl}/admin/`);
  const csp = response.headers.get("content-security-policy");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-powered-by"), null);
});

test("CORS nur fuer freigegebene Herkunft", async () => {
  const allowed = await fetch(`${baseUrl}/wp-json/wp/v2/settings`, { headers: { Origin: "https://ff-hausmannstaetten.example" } });
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://ff-hausmannstaetten.example");
  const foreign = await fetch(`${baseUrl}/wp-json/wp/v2/settings`, { headers: { Origin: "https://boese.example" } });
  assert.equal(foreign.headers.get("access-control-allow-origin"), null);
});

test("/health verraet keine internen Zahlen", async () => {
  assert.deepEqual(await (await fetch(`${baseUrl}/health`)).json(), { status: "ok" });
});

test("Fehler liefern keine Stacktraces", async () => {
  const response = await api("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...EDITOR },
    body: "{kein json",
  });
  assert.equal(response.status, 400);
  const text = await response.text();
  assert.ok(!/at .*\.js:\d+/.test(text), text);
});

test("Login-Endpunkt ist pro IP begrenzt", async () => {
  let last;
  for (let i = 0; i < 14; i += 1) {
    last = await api("/auth/login", json("POST", { username: `x${i}xx`, password: "falschfalschfalsch" }));
  }
  assert.equal(last.status, 429);
});
