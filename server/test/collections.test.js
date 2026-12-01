/**
 * Geschichte, Feuerwehrhaus, Veranstaltungen und Rollen (Master/Admin).
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ff-collections-test-"));
process.env.FF_DATA_DIR = TMP;
process.env.FF_DB_FILE = path.join(TMP, "test.sqlite");
process.env.FF_UPLOAD_DIR = path.join(TMP, "uploads");

const app = require("../src/server");
const { buildIcs, isPromoted, isUpcoming, todayInVienna } = require("../src/calendar");
const { loginAs } = require("./helpers");

let server;
let baseUrl;
let EDITOR;
let ADMIN;
let MASTER;

const api = (pathname, options = {}) => fetch(`${baseUrl}/api/v1${pathname}`, options);
const send = (method, body, headers) => ({
  method,
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  EDITOR = await loginAs(baseUrl, "redakteur", "editor");
  ADMIN = await loginAs(baseUrl, "admin.konto", "admin");
  MASTER = await loginAs(baseUrl, "master.konto", "master");
});

test.after(() => {
  server.close();
  require("../src/db").db.close();
  fs.rmSync(TMP, { recursive: true, force: true });
});

/* ------------------------------------------------------------------ Rollen */

test("Admin verwaltet Redakteure, aber keine Admins oder Master", async () => {
  const editor = await api("/users", send("POST", { username: "neu.red", password: "ein-langes-passwort", role: "editor" }, ADMIN));
  assert.equal(editor.status, 201);
  const admin = await api("/users", send("POST", { username: "neu.admin", password: "ein-langes-passwort", role: "admin" }, ADMIN));
  assert.equal(admin.status, 403);
  const master = await api("/users", send("POST", { username: "neu.master", password: "ein-langes-passwort", role: "master" }, ADMIN));
  assert.equal(master.status, 403);
});

test("Master darf Admins anlegen und Rollen vergeben", async () => {
  const created = await api("/users", send("POST", { username: "zweiter.admin", password: "ein-langes-passwort", role: "admin" }, MASTER));
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const demoted = await api(`/users/${id}`, send("PATCH", { role: "editor" }, MASTER));
  assert.equal((await demoted.json()).role, "editor");
});

test("Admin kann den Master weder aendern noch loeschen", async () => {
  const users = await (await api("/users", { headers: MASTER })).json();
  const master = users.find((u) => u.role === "master");
  assert.equal((await api(`/users/${master.id}`, send("PATCH", { active: false }, ADMIN))).status, 403);
  assert.equal((await api(`/users/${master.id}`, { method: "DELETE", headers: ADMIN })).status, 403);
});

test("Der letzte Master kann sich nicht selbst herabstufen", async () => {
  const users = await (await api("/users", { headers: MASTER })).json();
  const master = users.find((u) => u.role === "master");
  assert.equal((await api(`/users/${master.id}`, send("PATCH", { role: "admin" }, MASTER))).status, 409);
});

/* -------------------------------------------------------------- Geschichte */

test("Geschichte: anlegen, chronologisch sortieren, deaktivieren", async () => {
  const later = await (await api("/history", send("POST", { year: "1950", title: "Später" }, EDITOR))).json();
  const earlier = await (await api("/history", send("POST", { year: "um 1900", title: "Früher", placeholder: true }, EDITOR))).json();
  assert.equal(earlier.placeholder, true);

  // Die Migration legt bereits eine Grundstruktur an; hier nur die eigenen Eintraege.
  const mine = (list) => list.map((e) => e.title).filter((t) => ["Früher", "Später"].includes(t));
  assert.deepEqual(mine(await (await api("/history")).json()), ["Früher", "Später"], "nach Jahreszahl sortiert");

  await api(`/history/${later.id}`, send("PATCH", { active: false }, EDITOR));
  assert.deepEqual(mine(await (await api("/history")).json()), ["Früher"]);
  const all = await (await api("/history?include_inactive=1", { headers: EDITOR })).json();
  assert.deepEqual(mine(all), ["Früher", "Später"], "Redaktion sieht auch deaktivierte");
});

test("Geschichte: Quellenangabe nur fuer die Redaktion", async () => {
  const created = await (await api("/history", send("POST", { year: "1877", title: "Mit Quelle", source: "Chronik S. 27" }, EDITOR))).json();
  assert.equal(created.source, "Chronik S. 27");
  const publicEntry = (await (await api("/history")).json()).find((e) => e.id === created.id);
  assert.ok(publicEntry, "oeffentlich sichtbar");
  assert.equal("source" in publicEntry, false, "keine Quelle in der oeffentlichen Antwort");
  const editorEntry = (await (await api("/history", { headers: EDITOR })).json()).find((e) => e.id === created.id);
  assert.equal(editorEntry.source, "Chronik S. 27");
  await api(`/history/${created.id}`, send("DELETE", undefined, EDITOR));
});

test("Geschichte: manuelle Reihenfolge", async () => {
  await api("/settings", send("PATCH", { "history.order": "manual" }, EDITOR));
  const all = await (await api("/history?include_inactive=1", { headers: EDITOR })).json();
  const reversed = all.map((e) => e.id).reverse();
  await api("/history/order", send("PUT", { ids: reversed }, EDITOR));
  const after = await (await api("/history?include_inactive=1", { headers: EDITOR })).json();
  assert.deepEqual(after.map((e) => e.id), reversed);
  await api("/settings", send("PATCH", { "history.order": "year" }, EDITOR));
});

test("Ohne Anmeldung kein Schreiben, ungueltige Bildadressen abgelehnt", async () => {
  assert.equal((await api("/history", send("POST", { title: "x" }, {}))).status, 401);
  const bad = await api("/history", send("POST", { title: "x", image_url: "javascript:alert(1)" }, EDITOR));
  assert.equal(bad.status, 400);
});

/* ----------------------------------------------------------- Feuerwehrhaus */

test("Feuerwehrhaus: Bereich mit mehreren Bildern", async () => {
  const created = await api("/house", send("POST", {
    title: "Fahrzeughalle",
    body: "Text",
    images: [{ url: "/images/a.jpg", caption: "A" }, { url: "https://example.org/b.jpg", caption: "B" }],
  }, EDITOR));
  assert.equal(created.status, 201);
  const section = await created.json();
  assert.equal(section.images.length, 2);
  assert.match(section.images[0].image.src, /\/images\/a\.jpg$/);
});

/* --------------------------------------------------------- Veranstaltungen */

test("Veranstaltungen: nur beworbene erscheinen, Revision aendert sich", async () => {
  const running = await (await api("/events", send("POST", {
    title: "Ball der Feuerwehr", starts_at: `${day(10)}T20:00`, location: "Rüsthaus", promote_from: day(-1),
  }, EDITOR))).json();
  await api("/events", send("POST", { title: "Noch nicht", starts_at: `${day(60)}T10:00`, promote_from: day(30) }, EDITOR));
  await api("/events", send("POST", { title: "Vorbei", starts_at: `${day(-5)}T10:00` }, EDITOR));

  const current = await (await api("/events/current")).json();
  assert.deepEqual(current.map((e) => e.title), ["Ball der Feuerwehr"]);
  assert.match(current[0].calendar_url, /\/events\/\d+\/calendar\.ics$/);

  await new Promise((resolve) => setTimeout(resolve, 1100));
  const edited = await (await api(`/events/${running.id}`, send("PATCH", { location: "Festsaal" }, EDITOR))).json();
  assert.notEqual(edited.revision, running.revision, "geaenderte Veranstaltung bekommt neue Revision");

  assert.equal((await api("/events")).status, 401, "vollstaendige Liste nur fuer die Redaktion");
});

test("Veranstaltung: Ende vor Beginn wird abgelehnt", async () => {
  const response = await api("/events", send("POST", { title: "Falsch", starts_at: "2026-12-24T18:00", ends_at: "2026-12-24T10:00" }, EDITOR));
  assert.equal(response.status, 400);
});

test("Events-Seite: alle aktiven bis einschliesslich ihres Tages, oeffentlich", async () => {
  const today = todayInVienna();
  await api("/events", send("POST", { title: "Heute", starts_at: `${today}T08:00` }, EDITOR));
  await api("/events", send("POST", { title: "Ausgeblendet", starts_at: `${day(20)}T10:00`, active: false }, EDITOR));
  const response = await api("/events/upcoming");
  assert.equal(response.status, 200, "ohne Anmeldung abrufbar");
  const titles = (await response.json()).map((e) => e.title);
  assert.deepEqual(titles, ["Heute", "Ball der Feuerwehr", "Noch nicht"], "auch nicht beworbene, ohne vergangene und inaktive");
});

test("isUpcoming: sichtbar bis einschliesslich Veranstaltungstag (Wiener Zeit)", () => {
  // 23.12. 23:30 in Wien (Winterzeit, UTC+1) = 22:30 UTC
  const lateEvening = new Date("2026-12-23T22:30:00Z");
  // 24.12. 00:30 in Wien = 23:30 UTC am 23.12.
  const afterMidnight = new Date("2026-12-23T23:30:00Z");
  const event = { active: true, starts_at: "2026-12-23T18:00", ends_at: "" };
  assert.equal(isUpcoming(event, lateEvening), true);
  assert.equal(isUpcoming(event, afterMidnight), false, "ab dem Folgetag in Wien weg, obwohl UTC noch 23.12.");
  assert.equal(isUpcoming({ ...event, active: false }, lateEvening), false);
  assert.equal(isUpcoming({ active: true, starts_at: "2026-12-22", ends_at: "2026-12-24", all_day: true }, afterMidnight), true, "mehrtaegig bis zum letzten Tag");
  assert.equal(isUpcoming({ active: true, starts_at: "2026-12-23", ends_at: "", all_day: true }, lateEvening), true);
});

test("Kalenderdatei ist gueltiges iCalendar", async () => {
  const [event] = await (await api("/events/current")).json();
  const response = await fetch(event.calendar_url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/calendar/);
  const ics = await response.text();
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(ics, /DTSTART;TZID=Europe\/Vienna:\d{8}T200000/);
  assert.match(ics, /DTEND;TZID=Europe\/Vienna:\d{8}T220000/, "ohne Ende: zwei Stunden");
  assert.match(ics, /LOCATION:Festsaal/);
  assert.match(ics, /BEGIN:VTIMEZONE/);
});

test("ICS: Sonderzeichen, lange Zeilen und ganztaegige Termine", () => {
  const ics = buildIcs({
    id: 1, title: "Fest; mit, Komma", description: "Zeile 1\nZeile 2 ".repeat(20), starts_at: "2026-07-04", all_day: true,
  });
  assert.match(ics, /SUMMARY:Fest\\; mit\\, Komma/);
  assert.match(ics, /DTSTART;VALUE=DATE:20260704/);
  assert.match(ics, /DTEND;VALUE=DATE:20260705/);
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test("isPromoted beachtet Zeitraum und Aktiv-Schalter", () => {
  const now = new Date("2026-12-01T12:00:00");
  assert.equal(isPromoted({ active: true, starts_at: "2026-12-24T18:00", promote_from: "", promote_until: "" }, now), true);
  assert.equal(isPromoted({ active: false, starts_at: "2026-12-24T18:00", promote_from: "", promote_until: "" }, now), false);
  assert.equal(isPromoted({ active: true, starts_at: "2026-12-24T18:00", promote_from: "2026-12-10", promote_until: "" }, now), false);
  assert.equal(isPromoted({ active: true, starts_at: "2026-11-24T18:00", promote_from: "", promote_until: "" }, now), false);
});

/* ------------------------------------------------------------ Einstellungen */

test("Social-Media-Felder nehmen nur echte Profiladressen an", async () => {
  const ok = await api("/settings", send("PATCH", { "social.instagram": "https://www.instagram.com/beispiel" }, EDITOR));
  assert.equal(ok.status, 200);
  const bad = await api("/settings", send("PATCH", { "social.facebook": "javascript:alert(1)" }, EDITOR));
  assert.equal(bad.status, 400);
  const settings = await (await api("/settings")).json();
  assert.equal(settings["contact.commanderName"], "HBI Thomas Molidor", "Startwert aus der Migration");
});
