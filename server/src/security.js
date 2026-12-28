/**
 * Sicherheitsschicht der API.
 *
 * - HTTP-Sicherheitsheader (Helmet) mit strikter Content-Security-Policy
 * - HTTPS-Zwang in Produktion (FF_FORCE_HTTPS=1), HSTS
 * - CORS nur fuer freigegebene Herkuenfte und nur fuer Lesezugriffe
 * - Sitzung aus HttpOnly-Cookie, Rechtepruefung je Endpunkt
 * - CSRF-Schutz: SameSite=Strict-Cookie + Token im Header + Origin-Pruefung
 * - Rate-Limits gegen Brute-Force und automatisierte Abfragen
 */
const crypto = require("crypto");
const helmet = require("helmet");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const auth = require("./auth");
const secondFactor = require("./second-factor");
const audit = require("./audit");

const PRODUCTION = process.env.NODE_ENV === "production";
const FORCE_HTTPS = process.env.FF_FORCE_HTTPS === "1" || (PRODUCTION && process.env.FF_FORCE_HTTPS !== "0");

/* ------------------------------------------------------------------ Header */

const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'"],
      "style-src": ["'self'"],
      // Vorschaubilder in der Redaktion koennen auch von der alten
      // WordPress-Seite kommen; Bilder koennen keinen Code ausfuehren.
      "img-src": ["'self'", "data:", "blob:", "https:", "http:"],
      "font-src": ["'self'"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
      ...(FORCE_HTTPS ? { "upgrade-insecure-requests": [] } : {}),
    },
  },
  // Bilder und JSON werden von der Website (anderer Origin) geladen.
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  strictTransportSecurity: FORCE_HTTPS ? { maxAge: 63_072_000, includeSubDomains: true } : false,
});

/** Hochgeladene Dateien: nie als Dokument interpretieren, nie einbetten. */
const uploadHeaders = (req, res, next) => {
  res.set("Content-Security-Policy", "default-src 'none'; img-src 'self'; sandbox");
  res.set("X-Content-Type-Options", "nosniff");
  next();
};

const PUBLIC_ORIGIN = (() => {
  try {
    const url = new URL(process.env.FF_PUBLIC_URL || "");
    return `https://${url.host}`;
  } catch {
    return "https://localhost";
  }
})();

const enforceHttps = (req, res, next) => {
  if (!FORCE_HTTPS || req.secure) return next();
  if (req.method === "GET" || req.method === "HEAD") {
    // Ziel nie aus dem Host-Header bauen (offene Weiterleitung), sondern aus
    // der konfigurierten oeffentlichen Adresse.
    return res.redirect(308, `${PUBLIC_ORIGIN}${req.originalUrl}`);
  }
  return res.status(403).json({ code: "rest_https_required", message: "Nur über HTTPS erlaubt.", data: { status: 403 } });
};

/* -------------------------------------------------------------------- CORS */

/**
 * Erlaubte Herkuenfte aus FF_CORS_ORIGIN (kommagetrennt). Ohne Angabe nur
 * die lokalen Entwicklungsserver - nie "*" mit Zugangsdaten.
 */
const allowedOrigins = (process.env.FF_CORS_ORIGIN || "http://localhost:3000,http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const corsMiddleware = cors({
  origin: (origin, done) => done(null, !origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)),
  // Von anderen Seiten aus nur lesen; geschrieben wird ausschliesslich aus
  // der Redaktion auf derselben Herkunft.
  methods: ["GET", "HEAD"],
  credentials: false,
  exposedHeaders: ["X-WP-Total", "X-WP-TotalPages"],
  maxAge: 600,
});

/* ----------------------------------------------------------------- Cookies */

const COOKIE = FORCE_HTTPS ? "__Host-ffh_session" : "ffh_session";

const readCookie = (req, name) => {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
};

const sessionCookie = (value, maxAgeMs) =>
  [
    `${COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    FORCE_HTTPS ? "Secure" : "",
    maxAgeMs !== undefined ? `Max-Age=${Math.floor(maxAgeMs / 1000)}` : "",
  ]
    .filter(Boolean)
    .join("; ");

const setSessionCookie = (res, token, maxAgeMs) => res.append("Set-Cookie", sessionCookie(token, maxAgeMs));
const clearSessionCookie = (res) => res.append("Set-Cookie", sessionCookie("", 0));

/**
 * Cookie der Anmelde-Zwischenstufe (nach dem Benutzerpasswort, vor der
 * zweiten Stufe). Gleiche Schutzattribute wie die Sitzung, aber nur fuer
 * die Anmelde-Endpunkte und hoechstens 5 Minuten gueltig. Er gewaehrt
 * keinerlei Zugriff auf geschuetzte Funktionen.
 */
const CHALLENGE_COOKIE = FORCE_HTTPS ? "__Secure-ffh_2fa" : "ffh_2fa";
const challengeCookie = (value, maxAgeMs) =>
  [
    `${CHALLENGE_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    FORCE_HTTPS ? "Secure" : "",
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
  ]
    .filter(Boolean)
    .join("; ");
const setChallengeCookie = (res, token, maxAgeMs) => res.append("Set-Cookie", challengeCookie(token, maxAgeMs));
const clearChallengeCookie = (res) => res.append("Set-Cookie", challengeCookie("", 0));
const readChallengeCookie = (req) => readCookie(req, CHALLENGE_COOKIE);

/* ---------------------------------------------------------------- Sitzung */

/**
 * Haengt die Sitzung (falls vorhanden) an req.session.
 *
 * Sitzungen gelten nur fuer Konten mit eingerichteter Authenticator-App.
 * Sitzungen aus der Zeit davor (oder nach dem Zuruecksetzen der App) werden
 * beendet - das Konto muss sich neu anmelden und dabei die App einrichten.
 */
const loadSession = (req, res, next) => {
  const token = readCookie(req, COOKIE);
  req.session = token ? auth.resolveSession(token) : null;
  if (req.session && !secondFactor.hasTotp(req.session.user.id)) {
    auth.destroySession(req.session.tokenHash);
    req.session = null;
  }
  if (token && !req.session) clearSessionCookie(res);
  next();
};

const deny = (res, status, message) =>
  res.status(status).json({ code: status === 401 ? "rest_not_logged_in" : "rest_forbidden", message, data: { status } });

const routeOf = (req) => `${req.method} ${req.baseUrl}${req.path}`.slice(0, 160);

/** Endpunkt nur mit Anmeldung und passendem Recht. */
const requirePermission = (permission) => (req, res, next) => {
  if (!req.session) {
    audit.log("access_denied", { req, detail: `${routeOf(req)} ohne Anmeldung` });
    return deny(res, 401, "Bitte anmelden.");
  }
  if (!auth.can(req.session.user, permission)) {
    audit.log("access_denied", { req, user: req.session.user, detail: `${routeOf(req)} ohne Recht ${permission}` });
    return deny(res, 403, "Dafür fehlt die Berechtigung.");
  }
  return next();
};

/* -------------------------------------------------------------------- CSRF */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const sameOrigin = (req, value) => {
  try {
    const url = new URL(value);
    return url.host === req.get("host");
  } catch {
    return false;
  }
};

/**
 * Schreibende Anfragen mit Sitzung brauchen das CSRF-Token der Sitzung im
 * Header X-CSRF-Token und - falls der Browser sie mitschickt - eine
 * Origin/Referer derselben Herkunft. Zusammen mit SameSite=Strict kann
 * keine fremde Seite im Namen der Redaktion schreiben.
 */
const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin") || req.get("referer");
  if (!req.session) {
    // Anmeldeschritte (ohne Sitzung): fremde Seiten duerfen niemanden in ein
    // Konto einloggen (Login-CSRF). Ohne Origin/Referer, z. B. curl, erlaubt.
    if (origin && !sameOrigin(req, origin)) {
      audit.log("csrf_rejected", { req, detail: `${routeOf(req)} fremde Herkunft` });
      return deny(res, 403, "Anfrage von fremder Herkunft abgelehnt.");
    }
    return next();
  }

  if (origin && !sameOrigin(req, origin)) {
    audit.log("csrf_rejected", { req, user: req.session.user, detail: `${routeOf(req)} fremde Herkunft` });
    return deny(res, 403, "Anfrage von fremder Herkunft abgelehnt.");
  }

  const sent = String(req.get("x-csrf-token") || "");
  const expected = req.session.csrf;
  const valid =
    sent.length === expected.length && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected));
  if (!valid) {
    audit.log("csrf_rejected", { req, user: req.session.user, detail: `${routeOf(req)} Token fehlt/ungültig` });
    return deny(res, 403, "Sicherheits-Token fehlt oder ist ungültig. Bitte die Seite neu laden.");
  }
  return next();
};

/* ------------------------------------------------------------- Rate-Limits */

const limitMessage = (message) => ({ code: "rest_rate_limited", message, data: { status: 429 } });

/**
 * Treffer protokollieren - je Limit und gekuerzter IP hoechstens einmal pro
 * Minute, damit ein Angriff das Protokoll nicht flutet.
 */
const lastLimitLog = new Map();
const limitHandler = (name) => (req, res, next, options) => {
  const key = `${name}|${audit.truncateIp(req.ip)}`;
  const now = Date.now();
  if ((lastLimitLog.get(key) ?? 0) < now - 60_000) {
    lastLimitLog.set(key, now);
    if (lastLimitLog.size > 5000) lastLimitLog.clear();
    audit.log("rate_limited", { req, user: req.session?.user, detail: `${name}: ${routeOf(req)}` });
  }
  res.status(options.statusCode).json(options.message);
};

/**
 * Allgemeine Grenze pro IP fuer die ganze API. Ein Seitenaufruf der
 * Website kostet rund 9 Anfragen; 1200/min erlauben damit auch vielen
 * Besuchern hinter einer gemeinsamen IP (Mobilfunk, Schule) das Laden und
 * bremsen trotzdem jeden Automaten mit mehr als 20 Anfragen pro Sekunde.
 */
const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: Number(process.env.FF_RATE_LIMIT_PER_MINUTE || 1200),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Zu viele Anfragen. Bitte kurz warten."),
  handler: limitHandler("api"),
});

/** Anmeldung: wenige Fehlversuche pro IP, erfolgreiche zaehlen nicht. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: Number(process.env.FF_LOGIN_LIMIT || 10),
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Zu viele Anmeldeversuche. Bitte in 15 Minuten erneut versuchen."),
  handler: limitHandler("login"),
});

/** Schreibzugriffe und Uploads pro Konto. */
const writeLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: Number(process.env.FF_WRITE_LIMIT || 600),
  keyGenerator: (req) => `user:${req.session?.user.id ?? "anon"}`,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Zu viele Änderungen in kurzer Zeit. Bitte kurz warten."),
  handler: limitHandler("write"),
});

module.exports = {
  PRODUCTION,
  FORCE_HTTPS,
  allowedOrigins,
  securityHeaders,
  uploadHeaders,
  enforceHttps,
  corsMiddleware,
  loadSession,
  requirePermission,
  csrfProtection,
  setSessionCookie,
  clearSessionCookie,
  setChallengeCookie,
  clearChallengeCookie,
  readChallengeCookie,
  apiLimiter,
  loginLimiter,
  writeLimiter,
};
