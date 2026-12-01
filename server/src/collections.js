/**
 * Redaktionelle Sammlungen: Geschichte, Feuerwehrhaus, Veranstaltungen.
 *
 * Alle drei sind geordnete Listen einfacher Eintraege mit denselben
 * Grundfunktionen (anlegen, aendern, loeschen, sortieren, deaktivieren).
 * Statt dreimal fast gleichem Code beschreibt hier je eine Spezifikation
 * Tabelle, Felder und Pruefregeln; Routen und Validierung entstehen daraus.
 *
 * Alle Abfragen laufen ueber Prepared Statements, Spaltennamen kommen nur
 * aus diesen Spezifikationen - nie aus der Anfrage.
 */
const { db } = require("./db");
const { ValidationError, IMAGE_URL } = require("./validate");

/* ------------------------------------------------------------------ Schema */

db.exec(`
  CREATE TABLE IF NOT EXISTS history_events (
    id          INTEGER PRIMARY KEY,
    year        TEXT    NOT NULL DEFAULT '',
    title       TEXT    NOT NULL,
    body        TEXT    NOT NULL DEFAULT '',
    image_url   TEXT    NOT NULL DEFAULT '',
    image_caption TEXT  NOT NULL DEFAULT '',
    placeholder INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    active      INTEGER NOT NULL DEFAULT 1,
    updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS house_sections (
    id          INTEGER PRIMARY KEY,
    title       TEXT    NOT NULL,
    body        TEXT    NOT NULL DEFAULT '',
    images      TEXT    NOT NULL DEFAULT '[]',
    placeholder INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    active      INTEGER NOT NULL DEFAULT 1,
    updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id            INTEGER PRIMARY KEY,
    title         TEXT    NOT NULL,
    description   TEXT    NOT NULL DEFAULT '',
    location      TEXT    NOT NULL DEFAULT '',
    starts_at     TEXT    NOT NULL,
    ends_at       TEXT    NOT NULL DEFAULT '',
    all_day       INTEGER NOT NULL DEFAULT 0,
    flyer_url     TEXT    NOT NULL DEFAULT '',
    promote_from  TEXT    NOT NULL DEFAULT '',
    promote_until TEXT    NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0,
    active        INTEGER NOT NULL DEFAULT 1,
    updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
  );
`);

/**
 * Interne Quellenangabe je Geschichtseintrag (z. B. Chronik-Seite). Nur fuer
 * die Redaktion sichtbar, nie auf der oeffentlichen Website.
 */
if (!db.prepare("PRAGMA table_info(history_events)").all().some((c) => c.name === "source")) {
  db.exec("ALTER TABLE history_events ADD COLUMN source TEXT NOT NULL DEFAULT ''");
}
/** Bild ohne Zuschnitt zeigen (z. B. breite Gruppenfotos). */
if (!db.prepare("PRAGMA table_info(history_events)").all().some((c) => c.name === "image_full")) {
  db.exec("ALTER TABLE history_events ADD COLUMN image_full INTEGER NOT NULL DEFAULT 0");
}

/* -------------------------------------------------------------- Feldtypen */

const fail = (message) => {
  throw new ValidationError(message);
};

const text = (max, { required = false } = {}) => (value, key) => {
  if (value === undefined || value === null) return required ? fail(`${key} fehlt.`) : undefined;
  if (typeof value !== "string" && typeof value !== "number") fail(`${key} muss Text sein.`);
  const out = String(value).replace(/\u0000/g, "").trim();
  if (required && !out) fail(`${key} darf nicht leer sein.`);
  if (out.length > max) fail(`${key} ist zu lang (höchstens ${max} Zeichen).`);
  return out;
};

const imageUrl = () => (value, key) => {
  const out = text(500)(value, key);
  if (out && !IMAGE_URL.test(out)) fail(`${key}: nur eigene Uploads oder https-Adressen.`);
  return out;
};

const flag = () => (value) => {
  if (value === undefined || value === null) return undefined;
  return value === true || value === 1 || value === "1" ? 1 : 0;
};

const order = () => (value, key) => {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100_000) fail(`${key} muss eine ganze Zahl sein.`);
  return n;
};

/** Datum mit optionaler Uhrzeit: 2026-12-24 oder 2026-12-24T17:00. */
const DATE_TIME = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/;
const dateTime = ({ required = false } = {}) => (value, key) => {
  const out = text(25, { required })(value, key);
  if (out && (!DATE_TIME.test(out) || Number.isNaN(Date.parse(out)))) {
    fail(`${key} muss ein Datum sein (JJJJ-MM-TT oder JJJJ-MM-TTThh:mm).`);
  }
  return out;
};

/** Bilderliste als JSON: [{ url, caption }]. */
const imageList = (maxItems) => (value, key) => {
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
  if (items.length > maxItems) fail(`${key}: höchstens ${maxItems} Bilder.`);
  return JSON.stringify(
    items.map((item, index) => {
      if (!item || typeof item !== "object") fail(`${key}[${index}] ist ungültig.`);
      const url = imageUrl()(item.url, `${key}[${index}].url`);
      if (!url) fail(`${key}[${index}]: Bildadresse fehlt.`);
      return { url, caption: text(200)(item.caption ?? "", `${key}[${index}].caption`) };
    })
  );
};

/* -------------------------------------------------------- Spezifikationen */

const SPECS = {
  history: {
    table: "history_events",
    required: ["title"],
    fields: {
      year: text(20),
      title: text(160, { required: true }),
      body: text(4000),
      image_url: imageUrl(),
      image_caption: text(300),
      source: text(1000),
      image_full: flag(),
      placeholder: flag(),
      sort_order: order(),
      active: flag(),
    },
  },
  house: {
    table: "house_sections",
    required: ["title"],
    json: ["images"],
    fields: {
      title: text(160, { required: true }),
      body: text(4000),
      images: imageList(20),
      placeholder: flag(),
      sort_order: order(),
      active: flag(),
    },
  },
  events: {
    table: "events",
    required: ["title", "starts_at"],
    fields: {
      title: text(160, { required: true }),
      description: text(2000),
      location: text(200),
      starts_at: dateTime({ required: true }),
      ends_at: dateTime(),
      all_day: flag(),
      flyer_url: imageUrl(),
      promote_from: dateTime(),
      promote_until: dateTime(),
      sort_order: order(),
      active: flag(),
    },
    /** Zusaetzliche Pruefung ueber mehrere Felder. */
    check: (row) => {
      if (row.ends_at && row.ends_at < row.starts_at) fail("Das Ende liegt vor dem Beginn.");
      if (row.promote_from && row.promote_until && row.promote_until < row.promote_from) {
        fail("„Bewerben bis“ liegt vor „Bewerben ab“.");
      }
    },
  },
};

/* ---------------------------------------------------------------- Zugriff */

const hydrate = (spec, row) => {
  if (!row) return undefined;
  const out = { ...row, active: row.active === 1 };
  if ("placeholder" in row) out.placeholder = row.placeholder === 1;
  if ("all_day" in row) out.all_day = row.all_day === 1;
  if ("image_full" in row) out.image_full = row.image_full === 1;
  for (const key of spec.json ?? []) {
    try {
      out[key] = JSON.parse(row[key] || "[]");
    } catch {
      out[key] = [];
    }
  }
  return out;
};

const pick = (spec, body, { create }) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) fail("Der Anfrageinhalt fehlt oder ist ungültig.");
  const out = {};
  for (const [key, check] of Object.entries(spec.fields)) {
    if (!(key in body)) continue;
    const value = check(body[key], key);
    if (value !== undefined) out[key] = value;
  }
  if (create) for (const key of spec.required) if (out[key] === undefined || out[key] === "") fail(`${key} fehlt.`);
  return out;
};

const collection = (name) => {
  const spec = SPECS[name];
  const columns = Object.keys(spec.fields);

  const get = (id) => hydrate(spec, db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).get(id));

  const list = ({ includeInactive = false } = {}) =>
    db.prepare(`SELECT * FROM ${spec.table} ${includeInactive ? "" : "WHERE active = 1"} ORDER BY sort_order, id`)
      .all()
      .map((row) => hydrate(spec, row));

  const create = (body) => {
    const data = pick(spec, body, { create: true });
    spec.check?.({ ...data });
    if (data.sort_order === undefined) {
      data.sort_order = db.prepare(`SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM ${spec.table}`).get().n;
    }
    const keys = Object.keys(data);
    const info = db.prepare(
      `INSERT INTO ${spec.table} (${keys.join(", ")}) VALUES (${keys.map((k) => `@${k}`).join(", ")})`
    ).run(data);
    return get(info.lastInsertRowid);
  };

  const update = (id, body) => {
    const current = db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).get(id);
    if (!current) return undefined;
    const data = pick(spec, body, { create: false });
    spec.check?.({ ...current, ...data });
    const keys = Object.keys(data).filter((key) => columns.includes(key));
    if (keys.length) {
      db.prepare(
        `UPDATE ${spec.table} SET ${keys.map((k) => `${k} = @${k}`).join(", ")},
           updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = @id`
      ).run({ ...data, id });
    }
    return get(id);
  };

  const remove = (id) => db.prepare(`DELETE FROM ${spec.table} WHERE id = ?`).run(id).changes > 0;

  /** Neue Reihenfolge aus einer Liste von IDs. */
  const reorder = (ids) => {
    if (!Array.isArray(ids) || ids.length > 1000 || !ids.every((id) => Number.isInteger(id) && id > 0)) {
      fail("ids muss eine Liste von IDs sein.");
    }
    const set = db.prepare(`UPDATE ${spec.table} SET sort_order = ? WHERE id = ?`);
    db.transaction(() => ids.forEach((id, index) => set.run(index, id)))();
    return list({ includeInactive: true });
  };

  return { get, list, create, update, remove, reorder };
};

module.exports = {
  history: collection("history"),
  house: collection("house"),
  events: collection("events"),
};
