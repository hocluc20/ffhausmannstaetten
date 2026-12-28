/**
 * HTTPS-Weiterleitung: Ziel kommt aus FF_PUBLIC_URL, nie aus dem Host-Header.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

test("Weiterleitung ignoriert einen gefaelschten Host-Header", () => {
  process.env.FF_FORCE_HTTPS = "1";
  process.env.FF_PUBLIC_URL = "https://ff.example.at";
  delete require.cache[require.resolve("../src/security")];
  const { enforceHttps } = require("../src/security");
  let target;
  const req = { secure: false, method: "GET", originalUrl: "/wp-json/wp/v2/posts", get: () => "evil.example" };
  const res = { redirect: (status, url) => { target = { status, url }; } };
  enforceHttps(req, res, () => assert.fail("darf nicht weiterlaufen"));
  assert.deepEqual(target, { status: 308, url: "https://ff.example.at/wp-json/wp/v2/posts" });
});
