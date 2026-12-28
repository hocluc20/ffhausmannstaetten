/**
 * Pruefung der Umgebungsvariablen beim Start.
 *
 * Fehlt in Produktion etwas Wichtiges oder steht ein unsinniger Wert in einer
 * Variablen, bricht der Server mit einer klaren Meldung ab, statt mit einer
 * unsicheren oder kaputten Konfiguration zu laufen. Werte werden dabei nie
 * ausgegeben - nur die Namen der betroffenen Variablen.
 */

const positiveInt = (value) => /^\d+$/.test(value) && Number(value) > 0;

const isOrigin = (value) => {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
};

const isUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

/**
 * Liefert eine Liste von Problemen (leer = alles in Ordnung).
 * @param {NodeJS.ProcessEnv} env
 */
const checkEnvironment = (env = process.env) => {
  const problems = [];
  const has = (name) => env[name] !== undefined && env[name] !== "";
  const production = env.NODE_ENV === "production";

  if (has("NODE_ENV") && !["production", "development", "test"].includes(env.NODE_ENV)) {
    problems.push("NODE_ENV muss production, development oder test sein.");
  }
  if (has("PORT") && !(positiveInt(env.PORT) && Number(env.PORT) <= 65535)) {
    problems.push("PORT muss eine Portnummer zwischen 1 und 65535 sein.");
  }
  if (has("FF_FORCE_HTTPS") && !["0", "1"].includes(env.FF_FORCE_HTTPS)) {
    problems.push("FF_FORCE_HTTPS muss 0 oder 1 sein.");
  }
  if (has("FF_ADMIN") && !["on", "off"].includes(env.FF_ADMIN)) {
    problems.push("FF_ADMIN muss on oder off sein.");
  }
  if (has("FF_TRUST_PROXY") && !/^[\w.,:/ -]{1,200}$/.test(env.FF_TRUST_PROXY)) {
    problems.push("FF_TRUST_PROXY hat ein ungültiges Format (z. B. 1 für genau einen Proxy).");
  }
  for (const name of ["FF_RATE_LIMIT_PER_MINUTE", "FF_LOGIN_LIMIT", "FF_WRITE_LIMIT", "FF_BACKUP_KEEP"]) {
    if (has(name) && !positiveInt(env[name])) problems.push(`${name} muss eine positive ganze Zahl sein.`);
  }
  if (has("FF_PUBLIC_URL") && !isUrl(env.FF_PUBLIC_URL)) {
    problems.push("FF_PUBLIC_URL muss eine vollständige http(s)-Adresse sein.");
  }
  if (has("FF_CORS_ORIGIN")) {
    const origins = env.FF_CORS_ORIGIN.split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);
    const invalid = origins.filter((o) => o !== "*" && !isOrigin(o));
    if (invalid.length) problems.push("FF_CORS_ORIGIN enthält ungültige Herkünfte (erwartet z. B. https://example.at, kommagetrennt).");
    if (production && origins.includes("*")) problems.push("FF_CORS_ORIGIN darf in Produktion nicht * enthalten.");
  }
  if (has("FF_2FA_PASSWORD") && env.FF_2FA_PASSWORD.length < 12) {
    problems.push("FF_2FA_PASSWORD muss mindestens 12 Zeichen lang sein.");
  }

  if (production) {
    for (const name of ["FF_CORS_ORIGIN", "FF_PUBLIC_URL"]) {
      if (!has(name)) problems.push(`${name} fehlt (in Produktion erforderlich, siehe server/.env.example).`);
    }
    if (has("FF_PUBLIC_URL") && isUrl(env.FF_PUBLIC_URL) && new URL(env.FF_PUBLIC_URL).protocol !== "https:") {
      problems.push("FF_PUBLIC_URL muss in Produktion mit https:// beginnen.");
    }
    if (env.FF_FORCE_HTTPS === "0") problems.push("FF_FORCE_HTTPS=0 ist in Produktion nicht erlaubt.");
  }
  return problems;
};

/** Beim Start: bei Problemen mit klarer Meldung abbrechen. */
const assertEnvironment = (env = process.env) => {
  const problems = checkEnvironment(env);
  if (!problems.length) return;
  console.error("Konfigurationsfehler - der Server startet nicht:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
};

module.exports = { checkEnvironment, assertEnvironment };
