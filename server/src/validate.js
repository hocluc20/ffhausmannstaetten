/**
 * Eingabepruefung fuer alle schreibenden Endpunkte.
 *
 * Jede Entitaet hat eine Whitelist ihrer Felder mit Typ und Laenge.
 * Unbekannte Felder werden verworfen, ungueltige fuehren zu HTTP 400 mit
 * einer Meldung fuer die Redaktion - nie mit internen Details.
 *
 * SQL-Injection ist davon unabhaengig ausgeschlossen: das Repository
 * arbeitet durchgehend mit Prepared Statements. Diese Schicht sorgt dafuer,
 * dass nur sinnvolle, begrenzte Daten in der Datenbank landen.
 */
const sanitizeHtml = require("sanitize-html");

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.code = "rest_invalid_param";
  }
}

const fail = (message) => {
  throw new ValidationError(message);
};

/* ------------------------------------------------------------- Feldtypen */

const str = (max, { required = false, pattern, label } = {}) => (value, key) => {
  if (value === undefined || value === null) {
    if (required) fail(`${label || key} fehlt.`);
    return undefined;
  }
  if (typeof value !== "string" && typeof value !== "number") fail(`${label || key} muss Text sein.`);
  const text = String(value).replace(/\u0000/g, "").trim();
  if (required && !text) fail(`${label || key} darf nicht leer sein.`);
  if (text.length > max) fail(`${label || key} ist zu lang (höchstens ${max} Zeichen).`);
  if (pattern && text && !pattern.test(text)) fail(`${label || key} hat ein ungültiges Format.`);
  return text;
};

const int = (min, max) => (value, key) => {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(`${key} muss eine ganze Zahl zwischen ${min} und ${max} sein.`);
  return n;
};

const bool = () => (value, key) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "boolean") return value;
  if (value === 0 || value === 1 || value === "0" || value === "1") return Number(value) === 1;
  return fail(`${key} muss wahr oder falsch sein.`);
};

const oneOf = (values) => (value, key) => {
  if (value === undefined || value === null) return undefined;
  if (!values.includes(value)) fail(`${key} muss einer dieser Werte sein: ${values.join(", ")}.`);
  return value;
};

const list = (maxItems, item) => (value, key) => {
  if (value === undefined || value === null) return undefined;
  let items = value;
  if (typeof items === "string") {
    try {
      items = JSON.parse(items);
    } catch {
      fail(`${key} ist keine gültige Liste.`);
    }
  }
  if (!Array.isArray(items)) fail(`${key} muss eine Liste sein.`);
  if (items.length > maxItems) fail(`${key} hat zu viele Einträge (höchstens ${maxItems}).`);
  return items.map((entry, index) => item(entry, `${key}[${index}]`));
};

const shape = (fields) => (value, key) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${key} hat ein ungültiges Format.`);
  return pick(fields, value);
};

/** Datum im Format der Redaktion: 2026-07-11 oder 2026-07-11T07:05[:00][Z|+02:00]. */
const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Bildadresse: eigene Uploads, eigene Frontend-Bilder oder https. */
const IMAGE_URL = /^(?:\/uploads\/[\w./-]+|\/images\/[\w./-]+|https:\/\/[^\s"'<>]+)$/i;

/* ------------------------------------------------------------- Beitragstext */

/**
 * HTML im Beitragstext auf das beschraenken, was die Redaktion erzeugt:
 * Absaetze, einfache Auszeichnung, Listen, Links und Bilder. Skripte,
 * Event-Handler, Styles und javascript:-Links fallen weg.
 */
const cleanContent = (html) =>
  sanitizeHtml(String(html), {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "a", "img",
      "h2", "h3", "h4", "blockquote", "pre", "figure", "figcaption"],
    allowedAttributes: {
      a: ["href", "title", "rel", "target"],
      img: ["src", "alt", "width", "height", "loading"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    transformTags: {
      // Externe Links nie mit Zugriff auf window.opener oeffnen.
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }, true),
    },
  });

const html = (max) => (value, key) => {
  const text = str(max)(value, key);
  return text === undefined ? undefined : cleanContent(text);
};

/* -------------------------------------------------------------- Auswahl */

const pick = (fields, body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) fail("Der Anfrageinhalt fehlt oder ist ungültig.");
  const out = {};
  for (const [key, check] of Object.entries(fields)) {
    if (!(key in body)) continue;
    const value = check(body[key], key);
    if (value !== undefined) out[key] = value;
  }
  return out;
};

/** Pflichtfelder beim Anlegen, alles andere optional (auch beim Aendern). */
const requireFields = (data, fields) => {
  for (const field of fields) {
    if (data[field] === undefined || data[field] === "") fail(`${field} fehlt.`);
  }
  return data;
};

/* ------------------------------------------------------------ Entitaeten */

const POST = {
  title: str(200),
  slug: str(120, { pattern: SLUG }),
  excerpt: str(1000),
  content: html(200_000),
  date: str(40, { pattern: DATE, label: "date" }),
  status: oneOf(["publish", "draft"]),
  featured_media: int(0, 1e9),
  categories: list(50, int(1, 1e9)),
};

const CATEGORY = {
  name: str(100),
  slug: str(100, { pattern: SLUG }),
  parent: int(0, 1e9),
  description: str(500),
  kind: oneOf(["einsatz", "taetigkeit"]),
};

const MEMBER = {
  name: str(120),
  rank: str(80),
  function: str(160),
  team: str(80),
  sort_order: int(0, 10_000),
  portrait_media: int(0, 1e9),
  active: bool(),
};

const VEHICLE = {
  short: str(30),
  slug: str(60, { pattern: SLUG }),
  name: str(120),
  call_sign: str(80),
  description: str(3000),
  specs: list(30, shape({ label: str(60), value: str(60) })),
  tasks: list(30, str(200)),
  photos: list(30, shape({ url: str(500, { pattern: IMAGE_URL, label: "Foto-Adresse" }), caption: str(200) })),
  category_id: int(0, 1e9),
  sort_order: int(0, 10_000),
  active: bool(),
};

const MEDIA_PATCH = {
  alt_text: str(300),
  folder: str(60),
};

/** Nur diese Einstellungen sind pflegbar; berechnete Werte bleiben aussen vor. */
const SETTINGS = {
  "stats.members": str(6, { pattern: /^\d{1,6}$/ }),
  "stats.vehicles": str(4, { pattern: /^\d{1,4}$/ }),
  "stats.foundedYear": str(4, { pattern: /^\d{4}$/ }),
  "pages.membersVisible": oneOf(["0", "1"]),
  // Kontakt zum Kommandanten (Startseite, Menue, Kontaktseite)
  "contact.commanderName": str(120),
  "contact.commanderRole": str(80),
  "contact.commanderPhone": str(30, { pattern: /^\+?[0-9 ()/-]{0,30}$/ }),
  "contact.commanderEmail": str(120, { pattern: /^$|^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i }),
  // Weitere Kontaktpersonen (Kontaktseite) und allgemeine E-Mail-Adresse
  "contact.deputyName": str(120),
  "contact.deputyRole": str(80),
  "contact.deputyPhone": str(30, { pattern: /^\+?[0-9 ()/-]{0,30}$/ }),
  "contact.deputyEmail": str(120, { pattern: /^$|^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i }),
  "contact.extraName": str(120),
  "contact.extraRole": str(80),
  "contact.extraPhone": str(30, { pattern: /^\+?[0-9 ()/-]{0,30}$/ }),
  "contact.extraEmail": str(120, { pattern: /^$|^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i }),
  "contact.email": str(120, { pattern: /^$|^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i }),
  // Social Media - leer = nicht anzeigen
  "social.facebook": str(300, { pattern: /^$|^https:\/\/(www\.|m\.)?facebook\.com\/[^\s"<>]+$/i }),
  "social.instagram": str(300, { pattern: /^$|^https:\/\/(www\.)?instagram\.com\/[^\s"<>]+$/i }),
  // Reihenfolge der Geschichte: "year" (chronologisch) oder "manual"
  "history.order": oneOf(["year", "manual"]),
};

const USER_CREATE = {
  username: str(40),
  password: (value) => (typeof value === "string" ? value : fail("password fehlt.")),
  role: oneOf(["editor", "admin", "master"]),
  display_name: str(80),
};

const USER_PATCH = {
  password: (value) => (value === undefined ? undefined : typeof value === "string" ? value : fail("password muss Text sein.")),
  role: oneOf(["editor", "admin", "master"]),
  display_name: str(80),
  active: bool(),
};

module.exports = {
  ValidationError,
  cleanContent,
  IMAGE_URL,
  post: {
    create: (body) => requireFields(pick(POST, body), ["title"]),
    update: (body) => pick(POST, body),
  },
  category: {
    create: (body) => requireFields(pick(CATEGORY, body), ["name"]),
    update: (body) => pick(CATEGORY, body),
  },
  member: {
    create: (body) => requireFields(pick(MEMBER, body), ["name"]),
    update: (body) => pick(MEMBER, body),
  },
  vehicle: {
    create: (body) => requireFields(pick(VEHICLE, body), ["short"]),
    update: (body) => pick(VEHICLE, body),
  },
  media: { update: (body) => pick(MEDIA_PATCH, body) },
  settings: (body) => pick(SETTINGS, body),
  user: {
    create: (body) => requireFields(pick(USER_CREATE, body), ["username", "password"]),
    update: (body) => pick(USER_PATCH, body),
  },
};
