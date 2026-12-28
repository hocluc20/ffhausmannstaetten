/**
 * HTTP-Schnittstelle.
 *
 * Lesen ist oeffentlich und WordPress-kompatibel - aber nur das, was die
 * Website tatsaechlich anzeigt (veroeffentlichte Beitraege, aktive
 * Mitglieder und Fahrzeuge). Alles andere verlangt eine Anmeldung mit
 * passender Rolle; die Pruefung passiert ausschliesslich hier.
 *
 * Sicherheitsmassnahmen im Ueberblick: siehe SECURITY.md.
 */
// Konfiguration zuerst pruefen: bei fehlenden oder unsinnigen Werten mit
// klarer Meldung abbrechen, bevor Datenbank und Routen geladen werden.
if (require.main === module) require("./config").assertEnvironment();

const path = require("path");
const fs = require("fs");
const express = require("express");

const { UPLOAD_DIR } = require("./db");
const repo = require("./repository");
const auth = require("./auth");
const secondFactor = require("./second-factor");
const validate = require("./validate");
const images = require("./images");
const security = require("./security");
const audit = require("./audit");
const { runMigrations } = require("./migrations");
const collections = require("./collections");
const { buildIcs, isPromoted, isUpcoming } = require("./calendar");
const { categoryToWp, mediaToWp, postToWp, memberToJson, vehicleToJson, absoluteUrl, mediaImage } = require("./wp");

runMigrations();

const PORT = Number(process.env.PORT || 4000);
const ADMIN_DIR = path.join(__dirname, "..", "public", "admin");

const app = express();
app.disable("x-powered-by");

// Hinter einem Reverse Proxy (TLS-Terminierung) die echte Client-IP und
// das Protokoll aus X-Forwarded-* uebernehmen - sonst greifen Rate-Limits
// und HTTPS-Zwang falsch. Wert z. B. "1" fuer genau einen Proxy.
if (process.env.FF_TRUST_PROXY) {
  const value = process.env.FF_TRUST_PROXY;
  app.set("trust proxy", /^\d+$/.test(value) ? Number(value) : value);
}

app.use(security.enforceHttps);
app.use(security.securityHeaders);
app.use(security.corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(
  "/uploads",
  security.uploadHeaders,
  express.static(UPLOAD_DIR, {
    maxAge: "365d",
    // Varianten liegen unter zufaelligen Namen und aendern sich nie.
    immutable: true,
    index: false,
    dotfiles: "deny",
    fallthrough: false,
  })
);

/* --------------------------------------------------------------- Hilfsmittel */

const intParam = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const idList = (value) =>
  String(value ?? "")
    .split(",")
    .slice(0, 50)
    .map((part) => Number.parseInt(part, 10))
    .filter(Number.isFinite);

const paginate = (res, total, perPage) => {
  res.set("X-WP-Total", String(total));
  res.set("X-WP-TotalPages", String(Math.max(1, Math.ceil(total / perPage))));
};

const notFound = (res, what) =>
  res.status(404).json({ code: "rest_not_found", message: `${what} wurde nicht gefunden.`, data: { status: 404 } });

/** Darf diese Anfrage auch Unveroeffentlichtes sehen? */
const canSeeDrafts = (req) => auth.can(req.session?.user, "content:read");

const findMedia = (url) => repo.findMediaByUrl(url);

const requireRead = security.requirePermission("content:read");
const requireWrite = [security.requirePermission("content:write"), security.writeLimiter];
const requireMedia = [security.requirePermission("media:write"), security.writeLimiter];
const requireSettings = [security.requirePermission("settings:write"), security.writeLimiter];
const requireUsers = [security.requirePermission("users:manage"), security.writeLimiter];

const api = express.Router();
api.use(security.apiLimiter);
api.use(security.loadSession);
api.use(security.csrfProtection);
// Jede schreibende Anfrage der Redaktion: wer, was, wann (Sicherheitsprotokoll).
api.use(audit.adminActions);

/** Konto fuer das Protokoll (nur Kennung und Name). */
const accountOf = (userId) => {
  const user = userId ? auth.getUser(userId) : null;
  return user ? { id: user.id, username: user.username } : null;
};

/** Fehlversuch der zweiten Stufe zaehlen und protokollieren. */
const secondFactorFailure = (req, userId, event) => {
  const account = accountOf(userId);
  const lockedNow = auth.recordFailure(userId);
  audit.log(event, { req, user: account });
  if (lockedNow) audit.log("account_locked", { req, user: account, detail: "nach Fehlversuchen der zweiten Stufe" });
};

/* ---------------------------------------------------------------- Anmeldung */

const loginFailed = (res, status, message) =>
  res.status(status).json({ code: "rest_login_failed", message, data: { status } });

/** Sitzung erst nach beiden Stufen (neue Sitzungs-ID bei jeder Anmeldung). */
const startSession = (req, res, userId, remember, extra = {}) => {
  auth.recordSuccess(userId);
  auth.purgeExpiredSessions();
  const user = auth.getUser(userId);
  const session = auth.createSession(userId, { remember, userAgent: req.get("user-agent") });
  security.clearChallengeCookie(res);
  security.setSessionCookie(res, session.token, session.maxAge);
  res.set("Cache-Control", "no-store");
  res.json({
    user: auth.publicUser(user),
    csrf: session.csrf,
    permissions: auth.ROLES[user.role],
    second_factor: secondFactor.statusOf(userId),
    ...extra,
  });
};

const restartLogin = (res) => {
  security.clearChallengeCookie(res);
  return res.status(401).json({
    code: "rest_login_restart",
    message: "Die Anmeldung ist abgelaufen oder es gab zu viele Fehlversuche. Bitte erneut anmelden.",
    data: { status: 401, restart: true },
  });
};

/**
 * Stufe 1: Benutzername und Passwort. Bei Erfolg gibt es noch KEINE
 * Sitzung, nur eine kurzlebige Herausforderung fuer die zweite Stufe.
 */
api.post("/auth/login", security.loginLimiter, async (req, res) => {
  const { username, password, remember } = req.body ?? {};
  const result = await auth.authenticate(username, password);
  if (!result.ok) {
    // Unbekannte Namen werden nicht protokolliert (koennten ein vertipptes Passwort sein).
    audit.log(result.locked ? "login_blocked_locked" : "login_failed", { req, user: result.account, detail: result.account ? "" : "unbekanntes Konto" });
    if (result.lockedNow) audit.log("account_locked", { req, user: result.account, detail: "nach falschen Passwörtern" });
    return loginFailed(res, result.locked ? 429 : 401, result.message);
  }

  // Ohne Authenticator-App braucht die Einrichtung das Sicherheitspasswort;
  // ist auch das nicht eingerichtet, gibt es keine Anmeldung (sicherer Standard).
  if (!secondFactor.canSignIn(result.user.id)) {
    return res.status(503).json({
      code: "rest_2fa_not_configured",
      message: "Die zweite Anmeldestufe ist noch nicht eingerichtet. Bitte den Betreiber verständigen.",
      data: { status: 503 },
    });
  }

  const challenge = secondFactor.createChallenge(result.user.id, { remember: remember === true });
  security.clearSessionCookie(res);
  security.setChallengeCookie(res, challenge.token, challenge.maxAge);
  return res.json({ step: "second-factor", method: challenge.method, label: challenge.label, enroll: challenge.enroll });
});

/**
 * Stufe 2: Code aus der Authenticator-App bzw. Backup-Code. Konten ohne App
 * bestaetigen hier das Sicherheitspasswort und richten danach die App ein.
 */
api.post("/auth/second-factor", security.loginLimiter, async (req, res) => {
  const token = security.readChallengeCookie(req);
  const input = req.body?.code;
  const result = await secondFactor.verifyChallenge(token, typeof input === "string" ? input : "");

  if (result.ok) {
    if (auth.isLocked(result.userId)) {
      security.clearChallengeCookie(res);
      return loginFailed(res, 429, "Zu viele Fehlversuche. Bitte später erneut versuchen.");
    }
    if (result.enroll) {
      // Noch keine Sitzung: erst die App einrichten. Das Cookie gilt 10 Minuten.
      audit.log("enroll_started", { req, user: accountOf(result.userId) });
      security.setChallengeCookie(res, token, result.maxAge);
      res.set("Cache-Control", "no-store");
      return res.json({ step: "enroll", ...result.enroll });
    }
    audit.log(result.backupCode ? "login_backup_code" : "login_success", {
      req, user: accountOf(result.userId),
      detail: result.backupCode ? `noch ${result.backupCodesLeft} Backup-Codes` : "App-Code",
    });
    return startSession(req, res, result.userId, result.remember,
      result.backupCode ? { backup_code_used: true } : {});
  }

  if (result.wrongStep) {
    return res.status(409).json({ code: "rest_enroll_pending", message: "Bitte zuerst die Authenticator-App einrichten.", data: { status: 409 } });
  }
  if (result.userId) secondFactorFailure(req, result.userId, "second_factor_failed");
  if (result.restart) return restartLogin(res);
  return loginFailed(res, 401, "Der Code bzw. das Sicherheitspasswort ist falsch.");
});

/** Einrichtung der Authenticator-App abschliessen: erster Code aus der App. */
api.post("/auth/enroll", security.loginLimiter, (req, res) => {
  const token = security.readChallengeCookie(req);
  const input = req.body?.code;
  const result = secondFactor.completeEnrollment(token, typeof input === "string" ? input : "");

  if (result.ok) {
    if (auth.isLocked(result.userId)) {
      security.clearChallengeCookie(res);
      return loginFailed(res, 429, "Zu viele Fehlversuche. Bitte später erneut versuchen.");
    }
    // Backup-Codes nur dieses eine Mal im Klartext.
    audit.log("totp_enrolled", { req, user: accountOf(result.userId) });
    return startSession(req, res, result.userId, result.remember, { backup_codes: result.backupCodes });
  }
  if (result.wrongStep) {
    return res.status(409).json({ code: "rest_enroll_not_started", message: "Die Einrichtung wurde nicht begonnen.", data: { status: 409 } });
  }
  if (result.userId) secondFactorFailure(req, result.userId, "enroll_failed");
  if (result.restart) return restartLogin(res);
  return loginFailed(res, 401, "Der Code aus der App stimmt nicht. Uhrzeit des Handys prüfen und den aktuellen Code eingeben.");
});

/** Abbrechen der zweiten Stufe. */
api.post("/auth/second-factor/cancel", (req, res) => {
  secondFactor.cancelChallenge(security.readChallengeCookie(req));
  security.clearChallengeCookie(res);
  res.json({ ok: true });
});

/** Sicherheitspasswort aendern - nur Master, mit dem bisherigen als Bestaetigung. */
api.put("/security/second-factor", security.requirePermission("security:manage"), security.loginLimiter, async (req, res) => {
  const { current, next } = req.body ?? {};
  const valid = await secondFactor.METHODS["shared-password"].verify(req.session.user, current);
  if (!valid) {
    audit.log("shared_password_change_failed", { req, user: req.session.user });
    return res.status(403).json({ code: "rest_forbidden", message: "Das bisherige Sicherheitspasswort stimmt nicht.", data: { status: 403 } });
  }
  await secondFactor.setSharedPassword(next);
  return res.json({ ok: true });
});

api.post("/auth/logout", (req, res) => {
  if (req.session) {
    audit.log("logout", { req, user: req.session.user });
    auth.destroySession(req.session.tokenHash);
  }
  security.clearSessionCookie(res);
  res.json({ ok: true });
});

/** Die Redaktion fragt beim Laden, ob noch eine Sitzung besteht. */
api.get("/auth/session", (req, res) => {
  if (!req.session) return res.status(401).json({ code: "rest_not_logged_in", message: "Nicht angemeldet.", data: { status: 401 } });
  res.set("Cache-Control", "no-store");
  return res.json({
    user: req.session.user,
    csrf: req.session.csrf,
    permissions: auth.ROLES[req.session.user.role] ?? [],
    second_factor: secondFactor.statusOf(req.session.user.id),
  });
});

/** Neue Backup-Codes - nur mit aktuellem Code aus der App. Die alten werden ungueltig. */
api.post("/auth/backup-codes", security.loginLimiter, (req, res) => {
  if (!req.session) return res.status(401).json({ code: "rest_not_logged_in", message: "Bitte anmelden.", data: { status: 401 } });
  const code = req.body?.code;
  if (!secondFactor.verifyTotp(req.session.user.id, typeof code === "string" ? code : "")) {
    secondFactorFailure(req, req.session.user.id, "backup_codes_renew_failed");
    return res.status(403).json({ code: "rest_forbidden", message: "Der Code aus der App stimmt nicht.", data: { status: 403 } });
  }
  audit.log("backup_codes_renewed", { req, user: req.session.user });
  res.set("Cache-Control", "no-store");
  return res.json({ backup_codes: secondFactor.generateBackupCodes(req.session.user.id) });
});

/** Sicherheitsprotokoll - nur Master. */
api.get("/security/log", security.requirePermission("security:manage"), (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(audit.recent({ limit: req.query.limit, before: req.query.before }));
});

/* ------------------------------------------------------------------ Konten */

api.get("/users", requireUsers, (req, res) =>
  res.json(auth.listUsers().map((user) => ({ ...user, second_factor: secondFactor.statusOf(user.id) }))));

const forbiddenRank = (res) =>
  res.status(403).json({
    code: "rest_forbidden",
    message: "Admin- und Master-Konten kann nur der Master-Administrator verwalten.",
    data: { status: 403 },
  });

api.post("/users", requireUsers, async (req, res) => {
  const data = validate.user.create(req.body);
  if (!auth.mayManage(req.session.user, { targetRole: data.role ?? "editor" })) return forbiddenRank(res);
  res.status(201).json(await auth.createUser(data));
});

api.patch("/users/:id", requireUsers, async (req, res) => {
  const id = intParam(req.params.id, 0);
  const target = auth.getUser(id);
  if (!target) return notFound(res, "Das Konto");
  const data = validate.user.update(req.body);
  if (!auth.mayManage(req.session.user, { target, targetRole: data.role })) return forbiddenRank(res);
  return res.json(await auth.updateUser(id, data));
});

api.delete("/users/:id", requireUsers, (req, res) => {
  const id = intParam(req.params.id, 0);
  if (id === req.session.user.id) {
    return res.status(409).json({ code: "rest_self_delete", message: "Das eigene Konto kann nicht gelöscht werden.", data: { status: 409 } });
  }
  const target = auth.getUser(id);
  if (!target) return notFound(res, "Das Konto");
  if (!auth.mayManage(req.session.user, { target })) return forbiddenRank(res);
  auth.deleteUser(id);
  return res.json({ deleted: true });
});

/**
 * Authenticator-App eines Kontos zuruecksetzen (z. B. Handy verloren): App
 * und Backup-Codes werden entfernt, alle Sitzungen beendet. Beim naechsten
 * Login richtet das Konto die App mit dem Sicherheitspasswort neu ein.
 */
api.post("/users/:id/second-factor/reset", requireUsers, (req, res) => {
  const id = intParam(req.params.id, 0);
  const target = auth.getUser(id);
  if (!target) return notFound(res, "Das Konto");
  if (!auth.mayManage(req.session.user, { target })) return forbiddenRank(res);
  secondFactor.resetFor(id);
  auth.revokeSessionsOf(id);
  audit.log("second_factor_reset", { req, user: req.session.user, detail: `App von ${target.username} zurückgesetzt` });
  return res.json({ ok: true });
});

/** Eigenes Passwort aendern - verlangt das bisherige Passwort. */
api.post("/auth/password", security.loginLimiter, async (req, res) => {
  if (!req.session) return res.status(401).json({ code: "rest_not_logged_in", message: "Bitte anmelden.", data: { status: 401 } });
  const { current, next } = req.body ?? {};
  const result = await auth.authenticate(req.session.user.username, current);
  if (!result.ok) {
    audit.log("password_change_failed", { req, user: req.session.user });
    return res.status(403).json({ code: "rest_forbidden", message: "Das bisherige Passwort stimmt nicht.", data: { status: 403 } });
  }
  await auth.updateUser(req.session.user.id, { password: next });
  // updateUser beendet alle Sitzungen; direkt eine neue ausstellen.
  const session = auth.createSession(req.session.user.id, { userAgent: req.get("user-agent") });
  security.setSessionCookie(res, session.token, session.maxAge);
  return res.json({ ok: true, csrf: session.csrf });
});

/* ------------------------------------------- Geschichte, Haus, Termine */

/** Bildadresse plus Varianten fuer srcset. */
const imageOut = (req, url, alt) => {
  if (!url) return null;
  const media = findMedia(url);
  return mediaImage(media, req, alt) ?? { src: absoluteUrl(req, url), alt: alt || "" };
};

const historyOut = (req, row) => {
  // Die Quellenangabe ist eine interne Arbeitshilfe der Redaktion.
  const { source, ...rest } = row;
  return {
    ...rest,
    ...(canSeeDrafts(req) ? { source } : {}),
    image: imageOut(req, row.image_url, row.image_caption || row.title),
  };
};
const houseOut = (req, row) => ({
  ...row,
  images: row.images.map((img) => ({ ...img, image: imageOut(req, img.url, img.caption || row.title) })),
});
const eventOut = (req, row) => ({
  ...row,
  // Aendert sich bei jeder Bearbeitung: das Frontend zeigt eine
  // ueberarbeitete Veranstaltung damit erneut an.
  revision: row.updated_at,
  flyer: imageOut(req, row.flyer_url, `Flyer: ${row.title}`),
  calendar_url: `${absoluteUrl(req, "/api/v1/events/")}${row.id}/calendar.ics`,
});

/** "1889", "um 1900", "1950er" -> 1889, 1900, 1950 fuer die Sortierung. */
const yearKey = (value) => {
  const match = /\d{3,4}/.exec(String(value || ""));
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
};

const mountCollection = (pathName, store, toJson, { sort } = {}) => {
  api.get(`/${pathName}`, (req, res) => {
    const includeInactive = req.query.include_inactive === "1" && canSeeDrafts(req);
    let rows = store.list({ includeInactive });
    if (sort) rows = sort(rows);
    res.json(rows.map((row) => toJson(req, row)));
  });
  api.post(`/${pathName}`, requireWrite, (req, res) => res.status(201).json(toJson(req, store.create(req.body))));
  api.put(`/${pathName}/order`, requireWrite, (req, res) => res.json(store.reorder(req.body?.ids).map((row) => toJson(req, row))));
  api.patch(`/${pathName}/:id`, requireWrite, (req, res) => {
    const row = store.update(intParam(req.params.id, 0), req.body);
    return row ? res.json(toJson(req, row)) : notFound(res, "Der Eintrag");
  });
  api.delete(`/${pathName}/:id`, requireWrite, (req, res) =>
    store.remove(intParam(req.params.id, 0)) ? res.json({ deleted: true }) : notFound(res, "Der Eintrag")
  );
};

mountCollection("history", collections.history, historyOut, {
  sort: (rows) =>
    repo.listSettings()["history.order"] === "manual"
      ? rows
      : [...rows].sort((a, b) => yearKey(a.year) - yearKey(b.year) || a.sort_order - b.sort_order),
});
mountCollection("house", collections.house, houseOut);

/** Gerade beworbene Veranstaltungen (fuer das Popup), naechste zuerst. */
api.get("/events/current", (req, res) => {
  res.set("Cache-Control", "public, max-age=60");
  const rows = collections.events.list().filter((event) => isPromoted(event));
  rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  res.json(rows.map((row) => eventOut(req, row)));
});

/** Alle aktiven Veranstaltungen bis einschliesslich ihres Tages (Events-Seite), naechste zuerst. */
api.get("/events/upcoming", (req, res) => {
  res.set("Cache-Control", "public, max-age=60");
  const rows = collections.events.list().filter((event) => isUpcoming(event));
  rows.sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.sort_order - b.sort_order);
  res.json(rows.map((row) => eventOut(req, row)));
});

api.get("/events/:id/calendar.ics", (req, res) => {
  const event = collections.events.get(intParam(req.params.id, 0));
  if (!event || !event.active) return notFound(res, "Die Veranstaltung");
  const host = (process.env.FF_PUBLIC_URL || req.get("host") || "ffhausmannstaetten").replace(/^https?:\/\//, "").replace(/[/:].*$/, "");
  const slug = repo.slugify(event.title) || "veranstaltung";
  res.set("Content-Type", "text/calendar; charset=utf-8");
  res.set("Content-Disposition", `attachment; filename="${slug}.ics"`);
  return res.send(buildIcs(event, { host }));
});

// Die vollstaendige Liste (inkl. vergangener) braucht nur die Redaktion.
api.get("/events", requireRead, (req, res) => {
  res.json(collections.events.list({ includeInactive: true }).map((row) => eventOut(req, row)));
});
api.post("/events", requireWrite, (req, res) => res.status(201).json(eventOut(req, collections.events.create(req.body))));
api.patch("/events/:id", requireWrite, (req, res) => {
  const row = collections.events.update(intParam(req.params.id, 0), req.body);
  return row ? res.json(eventOut(req, row)) : notFound(res, "Die Veranstaltung");
});
api.delete("/events/:id", requireWrite, (req, res) =>
  collections.events.remove(intParam(req.params.id, 0)) ? res.json({ deleted: true }) : notFound(res, "Die Veranstaltung")
);

/* --------------------------------------------------------------- Kategorien */

api.get("/categories", (req, res) => {
  const perPage = Math.min(intParam(req.query.per_page, 10), 100);
  const page = intParam(req.query.page, 1);
  const { rows, total } = repo.listCategories({
    perPage,
    page,
    parent: req.query.parent !== undefined ? intParam(req.query.parent, 0) : undefined,
    slug: typeof req.query.slug === "string" ? req.query.slug.slice(0, 100) : undefined,
  });
  paginate(res, total, perPage);
  res.json(rows.map((row) => categoryToWp(row, req)));
});

api.get("/categories/:id", (req, res) => {
  const row = repo.getCategory(intParam(req.params.id, 0));
  return row ? res.json(categoryToWp(row, req)) : notFound(res, "Die Kategorie");
});

api.post("/categories", requireWrite, (req, res) => {
  res.status(201).json(categoryToWp(repo.createCategory(validate.category.create(req.body)), req));
});

api.patch("/categories/:id", requireWrite, (req, res) => {
  const row = repo.updateCategory(intParam(req.params.id, 0), validate.category.update(req.body));
  return row ? res.json(categoryToWp(row, req)) : notFound(res, "Die Kategorie");
});

api.delete("/categories/:id", requireWrite, (req, res) => {
  const id = intParam(req.params.id, 0);
  const row = repo.getCategory(id);
  if (!row) return notFound(res, "Die Kategorie");

  // Eine Elternkategorie zu loeschen wuerde ihre Kinder verwaisen lassen:
  // "fahrzeuge" weg heisst, dass das Frontend keine Fahrzeuge mehr findet.
  const children = repo.listCategories({ parent: id, perPage: 1 }).total;
  if (children > 0) {
    return res.status(409).json({
      code: "rest_has_children",
      message: `"${row.name}" hat noch ${children} Unterkategorie(n). Diese zuerst loeschen oder umhaengen.`,
      data: { status: 409, children },
    });
  }

  repo.deleteCategory(id);
  res.json({ deleted: true, previous: categoryToWp(row, req) });
});

/* ---------------------------------------------------------------- Beitraege */

api.get("/posts", (req, res) => {
  const perPage = Math.min(intParam(req.query.per_page, 10), 100);
  const page = intParam(req.query.page, 1);
  // Entwuerfe ("any", "draft") nur fuer angemeldete Redaktion; oeffentlich
  // immer nur Veroeffentlichtes - egal, was im Query steht.
  const requested = String(req.query.status || "publish");
  const status = canSeeDrafts(req) && ["any", "draft", "publish"].includes(requested) ? requested : "publish";
  const { items, total } = repo.listPosts({
    perPage,
    page,
    categories: idList(req.query.categories),
    search: typeof req.query.search === "string" ? req.query.search.slice(0, 100) : undefined,
    order: req.query.order === "asc" ? "asc" : "desc",
    status,
  });
  // _embed spart dem Frontend einen Request pro Beitragsbild.
  const embed = req.query._embed !== undefined && req.query._embed !== "0";
  paginate(res, total, perPage);
  res.json(items.map(({ row, categories, media }) =>
    postToWp(row, req, { categories, media: embed ? media : undefined, findMedia })
  ));
});

api.get("/posts/:id", (req, res) => {
  const found = repo.getPost(intParam(req.params.id, 0));
  if (!found || (found.row.status !== "publish" && !canSeeDrafts(req))) return notFound(res, "Der Beitrag");
  const embed = req.query._embed !== undefined && req.query._embed !== "0";
  res.json(postToWp(found.row, req, { categories: found.categories, media: embed ? found.media : undefined, findMedia }));
});

api.post("/posts", requireWrite, (req, res) => {
  const created = repo.createPost(validate.post.create(req.body));
  res.status(201).json(postToWp(created.row, req, { categories: created.categories, media: created.media, findMedia }));
});

api.patch("/posts/:id", requireWrite, (req, res) => {
  const updated = repo.updatePost(intParam(req.params.id, 0), validate.post.update(req.body));
  if (!updated) return notFound(res, "Der Beitrag");
  res.json(postToWp(updated.row, req, { categories: updated.categories, media: updated.media, findMedia }));
});

api.delete("/posts/:id", requireWrite, (req, res) => {
  const id = intParam(req.params.id, 0);
  const found = repo.getPost(id);
  if (!found) return notFound(res, "Der Beitrag");
  repo.deletePost(id);
  res.json({ deleted: true, previous: postToWp(found.row, req, { categories: found.categories }) });
});

/* ---------------------------------------------------------------- Mannschaft */

api.get("/members", (req, res) => {
  // Ausgetretene Mitglieder sieht nur die angemeldete Redaktion.
  const includeInactive = req.query.include_inactive === "1" && canSeeDrafts(req);
  const rows = repo.listMembers({ includeInactive });
  res.json(rows.map((row) => memberToJson(row, req, row.portrait_media ? repo.getMedia(row.portrait_media) : undefined)));
});

api.post("/members", requireWrite, (req, res) => {
  const row = repo.createMember(validate.member.create(req.body));
  res.status(201).json(memberToJson(row, req, repo.getMedia(row.portrait_media)));
});

api.patch("/members/:id", requireWrite, (req, res) => {
  const row = repo.updateMember(intParam(req.params.id, 0), validate.member.update(req.body));
  if (!row) return notFound(res, "Das Mitglied");
  res.json(memberToJson(row, req, repo.getMedia(row.portrait_media)));
});

api.delete("/members/:id", requireWrite, (req, res) => {
  const id = intParam(req.params.id, 0);
  const row = repo.getMember(id);
  if (!row) return notFound(res, "Das Mitglied");
  repo.deleteMember(id);
  res.json({ deleted: true, previous: memberToJson(row, req) });
});

/* ------------------------------------------------------------------ Fuhrpark */

api.get("/vehicles", (req, res) => {
  const includeInactive = req.query.include_inactive === "1" && canSeeDrafts(req);
  res.json(repo.listVehicles({ includeInactive }).map((vehicle) => vehicleToJson(vehicle, req, findMedia)));
});

api.get("/vehicles/:idOrSlug", (req, res) => {
  const raw = String(req.params.idOrSlug).slice(0, 80);
  // Die Detailseite ruft /vehicles/tlfa auf, die Redaktion /vehicles/3.
  const vehicle = /^\d+$/.test(raw) ? repo.getVehicle(Number(raw)) : repo.getVehicleBySlug(raw);
  if (!vehicle || (vehicle.active === false && !canSeeDrafts(req))) return notFound(res, "Das Fahrzeug");
  return res.json(vehicleToJson(vehicle, req, findMedia));
});

api.post("/vehicles", requireWrite, (req, res) => {
  res.status(201).json(vehicleToJson(repo.createVehicle(validate.vehicle.create(req.body)), req, findMedia));
});

api.patch("/vehicles/:id", requireWrite, (req, res) => {
  const vehicle = repo.updateVehicle(intParam(req.params.id, 0), validate.vehicle.update(req.body));
  if (!vehicle) return notFound(res, "Das Fahrzeug");
  res.json(vehicleToJson(vehicle, req, findMedia));
});

api.delete("/vehicles/:id", requireWrite, (req, res) => {
  const id = intParam(req.params.id, 0);
  const vehicle = repo.getVehicle(id);
  if (!vehicle) return notFound(res, "Das Fahrzeug");
  repo.deleteVehicle(id);
  res.json({ deleted: true, previous: vehicleToJson(vehicle, req) });
});

/* ------------------------------------------------------------ Einstellungen */

/**
 * Kennzahlen der Startseite: nur von der Redaktion gepflegte Werte
 * (Mitglieder, Fahrzeuge, Gruendungsjahr).
 *
 * Eine Einsatzzahl gibt es bewusst nicht mehr: Auf der Website werden nicht
 * alle Einsaetze veroeffentlicht, eine aus den Berichten gezaehlte Zahl waere
 * also falsch. Die frueheren Schluessel lassen sich auch nicht setzen.
 */
const REMOVED_SETTINGS = new Set(["stats.operationsThisYear", "stats.year"]);

const settingsPayload = () => {
  const settings = { ...repo.listSettings() };
  for (const key of REMOVED_SETTINGS) delete settings[key];
  return settings;
};

api.get("/settings", (req, res) => {
  res.json(settingsPayload());
});

api.patch("/settings", requireSettings, (req, res) => {
  const body = req.body ?? {};
  const rejected = Object.keys(body).filter((key) => REMOVED_SETTINGS.has(key));
  if (rejected.length) {
    return res.status(400).json({
      code: "rest_readonly_setting",
      message: `${rejected.join(", ")}: Einsatzzahlen werden nicht gefuehrt.`,
      data: { status: 400, rejected },
    });
  }
  repo.setSettings(validate.settings(body));
  res.json(settingsPayload());
});

/* ------------------------------------------------------------------- Medien */

// Die Mediathek als Ganzes ist ein Werkzeug der Redaktion; die Website
// fragt nur einzelne Bilder per ID ab.
api.get("/media", requireRead, (req, res) => {
  const perPage = Math.min(intParam(req.query.per_page, 10), 100);
  const page = intParam(req.query.page, 1);
  // ?folder=Fahrzeuge grenzt ein, ?folder= (leer) zeigt die unsortierten.
  const folder = typeof req.query.folder === "string" ? req.query.folder : undefined;
  const { rows, total } = repo.listMedia({ perPage, page, folder });
  paginate(res, total, perPage);
  res.json(rows.map((row) => mediaToWp(row, req)));
});

api.get("/media-folders", requireRead, (req, res) => {
  res.json(repo.listMediaFolders());
});

/** Ordner umbenennen oder zusammenlegen. */
api.patch("/media-folders", requireMedia, (req, res) => {
  const { from, to } = req.body ?? {};
  if (typeof from !== "string" || typeof to !== "string" || from.length > 60 || to.length > 60) {
    return res.status(400).json({ code: "rest_missing_param", message: "from und to fehlen oder sind zu lang." });
  }
  const moved = repo.renameMediaFolder(from, to);
  res.json({ moved, folders: repo.listMediaFolders() });
});

api.get("/media/:id", (req, res) => {
  const row = repo.getMedia(intParam(req.params.id, 0));
  return row ? res.json(mediaToWp(row, req)) : notFound(res, "Das Medium");
});

/** Header-Werte kommen prozentkodiert (Umlaute); ungueltiges Encoding -> Rohwert. */
const headerText = (req, name, max) => {
  const raw = String(req.get(name) || "");
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    value = raw;
  }
  return value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, max);
};

/**
 * Bild hochladen: Binaerdaten im Rumpf, Metadaten in Headern
 * (X-Filename, X-Folder, X-Alt-Text, optional X-Image-Profile).
 *
 * Die Datei wird geprueft, neu kodiert und in Varianten abgelegt (siehe
 * images.js); gespeichert wird nie das Original. Das fruehere Verlinken
 * beliebiger fremder URLs per JSON entfaellt.
 */
const rawBody = express.raw({ type: () => true, limit: images.MAX_BYTES });

api.post("/media", requireMedia, rawBody, async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ code: "rest_missing_param", message: "Bilddaten fehlen.", data: { status: 400 } });
  }
  const folder = headerText(req, "X-Folder", 60);
  const original = headerText(req, "X-Filename", 120) || "bild";
  const processed = await images.processUpload(req.body, {
    profile: headerText(req, "X-Image-Profile", 20),
    folder,
  });
  const row = repo.createMedia({
    // Nur zur Anzeige in der Mediathek - gespeichert wird unter dem Zufallsnamen.
    filename: `${repo.slugify(path.basename(original, path.extname(original))) || "bild"}${path.extname(processed.sourceUrl)}`,
    mimeType: processed.mimeType,
    sourceUrl: processed.sourceUrl,
    altText: headerText(req, "X-Alt-Text", 300),
    folder,
    storageKey: processed.storageKey,
    variants: processed.variants,
    width: processed.width,
    height: processed.height,
    profile: processed.profile,
    originalBytes: processed.originalBytes,
  });
  return res.status(201).json(mediaToWp(row, req));
});

/** Bild umbenennen (Alternativtext) oder in einen anderen Ordner schieben. */
api.patch("/media/:id", requireMedia, (req, res) => {
  const row = repo.updateMedia(intParam(req.params.id, 0), validate.media.update(req.body));
  return row ? res.json(mediaToWp(row, req)) : notFound(res, "Das Medium");
});

api.delete("/media/:id", requireMedia, (req, res) => {
  const id = intParam(req.params.id, 0);
  const row = repo.getMedia(id);
  if (!row) return notFound(res, "Das Medium");
  if (row.storage_key) {
    images.removeStored(row.storage_key);
  } else if (/^\/uploads\/[\w.-]+$/.test(row.source_url)) {
    // Altbestand: einzelne Datei direkt unter uploads/.
    fs.rmSync(path.join(UPLOAD_DIR, path.basename(row.source_url)), { force: true });
  }
  repo.deleteMedia(id);
  res.json({ deleted: true, previous: mediaToWp(row, req) });
});

/* ------------------------------------------------------------------- Mounts */

// Beide Pfade zeigen auf dieselbe API: der WP-Pfad, damit die Website
// unveraendert weiterverwendet werden kann, und der kurze fuer neue Clients.
app.use("/wp-json/wp/v2", api);
app.use("/api/v1", api);

// Redaktionsoberflaeche. FF_ADMIN=off blendet sie aus, wenn die Instanz nur
// ausliefern und nicht bearbeitet werden soll.
if (process.env.FF_ADMIN !== "off") {
  app.use("/admin", (req, res, next) => {
    // Die Oberflaeche selbst nie zwischenspeichern, damit Updates sofort greifen.
    res.set("Cache-Control", "no-cache");
    next();
  }, express.static(ADMIN_DIR, { index: "index.html", dotfiles: "deny" }));
}

/** Nur "laeuft" - keine Zahlen oder Konfiguration nach aussen. */
app.get("/health", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ status: "ok" });
});

app.use((req, res) => notFound(res, "Die Route"));

/**
 * Fehlerbehandlung: bekannte Fehler (Validierung, Upload, Konto) mit ihrer
 * Meldung; alles andere als generischer 500er ohne interne Details. Der
 * vollstaendige Fehler landet nur im Serverlog.
 */
// eslint-disable-next-line no-unused-vars -- Express erkennt den Fehlerhandler an der Signatur
app.use((error, req, res, next) => {
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ code: "rest_too_large", message: "Die Anfrage ist zu groß.", data: { status: 413 } });
  }
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ code: "rest_invalid_json", message: "Ungültiges JSON.", data: { status: 400 } });
  }
  const status = Number(error?.status);
  if (status >= 400 && status < 500 && error.message) {
    return res.status(status).json({ code: error.code || "rest_invalid", message: error.message, data: { status } });
  }
  console.error(error);
  return res.status(500).json({ code: "internal_error", message: "Interner Serverfehler.", data: { status: 500 } });
});

if (require.main === module) {
  secondFactor.initFromEnvironment().then((changed) => {
    if (changed) console.log("  Sicherheitspasswort (2FA) aus FF_2FA_PASSWORD übernommen - Variable jetzt wieder entfernen.");
    if (!secondFactor.isConfigured()) {
      console.log("  WARNUNG: Kein Sicherheitspasswort eingerichtet - Konten ohne Authenticator-App können sich nicht anmelden. Einrichten: npm run 2fa:set");
    }
  });
  if (security.allowedOrigins.includes("*")) {
    console.warn("WARNUNG: FF_CORS_ORIGIN=* erlaubt jeder Website das Auslesen der API.");
  }
  app.listen(PORT, () => {
    console.log(`FF Hausmannstaetten API laeuft auf http://localhost:${PORT}`);
    console.log(`  WordPress-kompatibel: http://localhost:${PORT}/wp-json/wp/v2`);
    if (process.env.FF_ADMIN !== "off") console.log(`  Redaktion:            http://localhost:${PORT}/admin`);
    if (auth.countMasters() === 0) {
      console.log("  Noch kein Master-Konto. Anlegen mit:  npm run user:add -- --master <benutzername>");
    }
  });
}

module.exports = app;
