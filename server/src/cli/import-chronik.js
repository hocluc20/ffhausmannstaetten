#!/usr/bin/env node
/**
 * Übernimmt die Einträge der Feuerwehrchronik (seed/chronik.json) in die
 * Geschichte.
 *
 *   npm run chronik:import -- <Bildordner>
 *
 * Der Bildordner enthält die aus der Chronik-PDF exportierten Fotos
 * (Dateinamen wie in chronik.json). Die Bilder laufen durch dieselbe
 * Verarbeitung wie Uploads im Adminbereich (Varianten, Master, Ordner
 * „Geschichte“) und landen in der Mediathek.
 *
 * - Bereits vorhandene Einträge (gleiches Jahr und gleiche Überschrift)
 *   werden übersprungen - das Skript kann gefahrlos erneut laufen.
 * - Die ursprünglichen Platzhalter-Einträge („Platzhalter: …“) werden
 *   entfernt, sobald die Chronik übernommen ist.
 * - Alle Einträge bleiben im Adminbereich voll bearbeitbar.
 */
const fs = require("fs");
const path = require("path");
const { db } = require("../db");
const { runMigrations } = require("../migrations");
const collections = require("../collections");
const images = require("../images");
const repo = require("../repository");

const SEED = path.join(__dirname, "..", "..", "seed", "chronik.json");

/** Alternativtext: Bildunterschrift ohne Fotonachweis. */
const altFrom = (caption) => caption.replace(/\s*Foto:.*$/, "").trim();

const main = async () => {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error("Aufruf: npm run chronik:import -- <Ordner mit den Chronik-Bildern>");
    process.exit(1);
  }
  runMigrations();

  const { eintraege } = JSON.parse(fs.readFileSync(SEED, "utf8"));
  const missing = eintraege.filter((entry) => !fs.existsSync(path.join(dir, entry.file)));
  if (missing.length) {
    console.error(`Bilder fehlen: ${missing.map((entry) => entry.file).join(", ")}`);
    process.exit(1);
  }

  const exists = db.prepare("SELECT id FROM history_events WHERE year = ? AND title = ?");
  let created = 0;
  for (const entry of eintraege) {
    if (exists.get(entry.year, entry.title)) {
      console.log(`übersprungen (vorhanden): ${entry.year} ${entry.title}`);
      continue;
    }
    const processed = await images.processUpload(fs.readFileSync(path.join(dir, entry.file)), {
      profile: "photo",
      folder: "Geschichte",
    });
    const media = repo.createMedia({
      filename: `chronik-${path.basename(entry.file, path.extname(entry.file))}${path.extname(processed.sourceUrl)}`,
      mimeType: processed.mimeType,
      sourceUrl: processed.sourceUrl,
      altText: altFrom(entry.image_caption).slice(0, 300),
      folder: "Geschichte",
      storageKey: processed.storageKey,
      variants: processed.variants,
      width: processed.width,
      height: processed.height,
      profile: processed.profile,
      originalBytes: processed.originalBytes,
    });
    collections.history.create({
      year: entry.year,
      title: entry.title,
      body: entry.body,
      image_url: media.source_url,
      image_caption: entry.image_caption,
      image_full: entry.image_full === true,
      source: entry.source,
      placeholder: false,
      active: true,
    });
    created += 1;
    console.log(`übernommen: ${entry.year} ${entry.title}`);
  }

  // Platzhalter der ersten Grundstruktur ersetzen.
  const removed = db
    .prepare("DELETE FROM history_events WHERE placeholder = 1 AND body LIKE 'Platzhalter:%'")
    .run().changes;
  // Chronologisch ordnen (gilt auch bei manueller Reihenfolge im Admin):
  // Einträge ohne Jahreszahl wie „Heute“ kommen ans Ende.
  if (created > 0) {
    const yearKey = (value) => {
      const match = /\d{3,4}/.exec(String(value || ""));
      return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
    };
    const rows = db.prepare("SELECT id, year, sort_order FROM history_events").all();
    rows.sort((a, b) => yearKey(a.year) - yearKey(b.year) || a.sort_order - b.sort_order);
    const update = db.prepare("UPDATE history_events SET sort_order = ? WHERE id = ?");
    db.transaction(() => rows.forEach((row, index) => update.run(index, row.id)))();
  }

  console.log(`Fertig: ${created} Einträge übernommen, ${removed} Platzhalter entfernt.`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
