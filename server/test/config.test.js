/**
 * Startpruefung der Umgebungsvariablen.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { checkEnvironment } = require("../src/config");

const PROD = { NODE_ENV: "production", FF_CORS_ORIGIN: "https://ff.example.at", FF_PUBLIC_URL: "https://ff.example.at" };

test("Gueltige Produktionskonfiguration ist in Ordnung", () => {
  assert.deepEqual(checkEnvironment({ ...PROD, FF_TRUST_PROXY: "1", PORT: "4000" }), []);
});

test("Entwicklung ohne Angaben ist in Ordnung", () => {
  assert.deepEqual(checkEnvironment({}), []);
});

test("Produktion ohne CORS-Herkunft und oeffentliche Adresse bricht ab", () => {
  const problems = checkEnvironment({ NODE_ENV: "production" });
  assert.ok(problems.some((p) => p.startsWith("FF_CORS_ORIGIN fehlt")));
  assert.ok(problems.some((p) => p.startsWith("FF_PUBLIC_URL fehlt")));
});

test("CORS * und HTTP-Adresse sind in Produktion verboten", () => {
  const problems = checkEnvironment({ ...PROD, FF_CORS_ORIGIN: "*", FF_PUBLIC_URL: "http://ff.example.at" });
  assert.ok(problems.some((p) => p.includes("nicht * enthalten")));
  assert.ok(problems.some((p) => p.includes("https://")));
});

test("Unsinnige Werte werden erkannt, ohne den Wert auszugeben", () => {
  const secret = "kurz";
  const problems = checkEnvironment({ PORT: "abc", FF_LOGIN_LIMIT: "-1", FF_2FA_PASSWORD: secret, FF_CORS_ORIGIN: "nicht-url" });
  assert.equal(problems.length, 4);
  assert.ok(problems.every((p) => !p.includes(secret)));
});
