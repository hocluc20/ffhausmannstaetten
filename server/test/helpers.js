/**
 * Gemeinsame Hilfen fuer die Tests: Konten anlegen, anmelden, Testbilder.
 */
const sharp = require("sharp");
const auth = require("../src/auth");
const secondFactor = require("../src/second-factor");

const PASSWORD = "testpasswort-sehr-lang-123";
const SECOND = "zweites-sicherheitspasswort-42";

/** Zweite Stufe fuer die Test-Datenbank einrichten (einmal je Datei). */
const ensureSecondFactor = async () => {
  if (!secondFactor.isConfigured()) await secondFactor.setSharedPassword(SECOND);
};

/** Legt ein Konto an und meldet es an; liefert Header mit Cookie und CSRF-Token. */
const loginAs = async (baseUrl, username, role = "editor") => {
  await ensureSecondFactor();
  await auth.createUser({ username, password: PASSWORD, role });
  const step1 = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: PASSWORD }),
  });
  if (!step1.ok) throw new Error(`Anmeldung (Stufe 1) fehlgeschlagen: ${step1.status}`);
  const challenge = step1.headers.getSetCookie().find((c) => c.includes("ffh_2fa=")).split(";")[0];
  const step2 = await fetch(`${baseUrl}/api/v1/auth/second-factor`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: challenge },
    body: JSON.stringify({ code: SECOND }),
  });
  if (!step2.ok) throw new Error(`Anmeldung (Stufe 2) fehlgeschlagen: ${step2.status}`);
  // Neues Konto: nach dem Sicherheitspasswort die Authenticator-App einrichten.
  const enroll = await step2.json();
  if (enroll.step !== "enroll") throw new Error("Einrichtung der App erwartet.");
  const step3 = await fetch(`${baseUrl}/api/v1/auth/enroll`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: challenge },
    body: JSON.stringify({ code: totpNow(enroll.secret) }),
  });
  if (!step3.ok) throw new Error(`Anmeldung (Einrichtung) fehlgeschlagen: ${step3.status}`);
  const { csrf } = await step3.json();
  const cookie = step3.headers.getSetCookie().find((c) => c.includes("ffh_session=")).split(";")[0];
  return { Cookie: cookie, "X-CSRF-Token": csrf, secret: enroll.secret };
};

/** Aktueller Code einer Authenticator-App fuer ein Geheimnis (Base32, ggf. mit Leerzeichen). */
const totpNow = (secret, offsetSteps = 0) =>
  secondFactor.codeAt(secret.replace(/\s/g, ""), secondFactor.currentStep() + offsetSteps);

/** Echtes, dekodierbares Testbild. */
const testImage = (format = "jpeg", { width = 1200, height = 800, alpha = false } = {}) =>
  sharp({
    create: {
      width,
      height,
      channels: alpha ? 4 : 3,
      background: alpha ? { r: 179, g: 43, b: 43, alpha: 0.8 } : { r: 179, g: 43, b: 43 },
    },
  })
    .toFormat(format)
    .toBuffer();

/** fetch mit Cookie-Speicher - Nodes fetch merkt sich keine Cookies. */
const cookieFetch = (baseUrl) => {
  let jar = "";
  return async (input, init = {}) => {
    const headers = new Headers(init.headers || {});
    if (jar) headers.set("cookie", jar);
    const response = await fetch(new URL(input, baseUrl).href, { ...init, headers });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(";");
      const value = pair.slice(pair.indexOf("=") + 1);
      jar = value ? pair : "";
    }
    return response;
  };
};

module.exports = {
  totpNow, PASSWORD, SECOND, ensureSecondFactor, loginAs, testImage, cookieFetch };
