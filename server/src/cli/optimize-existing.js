/**
 * Bereits vorhandene Bilder nachtraeglich optimieren.
 *
 *   npm run images:migrate            Probelauf: zeigt nur, was passieren wuerde
 *   npm run images:migrate -- --apply ausfuehren
 *
 * Vor jeder Aenderung wird gesichert:
 *   data/backups/<Zeitstempel>/database.sqlite   konsistente Kopie der Datenbank
 *   data/backups/<Zeitstempel>/uploads/          jede Originaldatei unveraendert
 *
 * Danach wird jedes Bild wie ein neuer Upload verarbeitet (siehe images.js),
 * der Mediendatensatz zeigt auf die neuen Varianten, und alle Verweise in
 * Beitragstexten und im Fuhrpark werden umgestellt. Die Originaldatei wird
 * aus dem oeffentlichen Ordner in die Sicherung verschoben.
 *
 * Bereits optimierte Bilder und fremde URLs (z. B. alte WordPress-Seite)
 * werden uebersprungen. Mehrfaches Ausfuehren ist unschaedlich.
 */
const fs = require("fs");
const path = require("path");
const { db, DATA_DIR, UPLOAD_DIR } = require("../db");
const repo = require("../repository");
const images = require("../images");

const APPLY = process.argv.includes("--apply");

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

const main = async () => {
  const rows = db.prepare("SELECT * FROM media WHERE storage_key = '' ORDER BY id").all();
  const candidates = rows.filter((row) => /^\/uploads\/[^/]+$/.test(row.source_url));
  const skipped = rows.length - candidates.length;

  console.log(`${candidates.length} Bild(er) zu optimieren, ${skipped} übersprungen (fremde URL).`);
  if (candidates.length === 0) return;
  if (!APPLY) {
    for (const row of candidates) console.log(`  #${row.id} ${row.source_url} (Ordner: ${row.folder || "-"})`);
    console.log("\nProbelauf. Mit --apply ausführen.");
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(DATA_DIR, "backups", stamp);
  fs.mkdirSync(path.join(backupDir, "uploads"), { recursive: true, mode: 0o700 });
  await db.backup(path.join(backupDir, "database.sqlite"));
  console.log(`Sicherung: ${backupDir}`);

  let before = 0;
  let after = 0;
  const replaceInPosts = db.prepare("UPDATE posts SET content = replace(content, ?, ?) WHERE instr(content, ?) > 0");

  for (const row of candidates) {
    const file = path.join(UPLOAD_DIR, path.basename(row.source_url));
    if (!fs.existsSync(file)) {
      console.log(`  #${row.id} übersprungen: Datei fehlt (${row.source_url})`);
      continue;
    }
    const buffer = fs.readFileSync(file);
    fs.copyFileSync(file, path.join(backupDir, "uploads", path.basename(file)));

    let processed;
    try {
      processed = await images.processUpload(buffer, { folder: row.folder });
    } catch (error) {
      console.log(`  #${row.id} übersprungen: ${error.message}`);
      continue;
    }

    db.transaction(() => {
      repo.replaceMediaFiles(row.id, processed);
      replaceInPosts.run(row.source_url, processed.sourceUrl, row.source_url);
      for (const vehicle of db.prepare("SELECT id, photos FROM vehicles").all()) {
        const photos = JSON.parse(vehicle.photos || "[]");
        let changed = false;
        for (const photo of photos) {
          if (photo && photo.url === row.source_url) {
            photo.url = processed.sourceUrl;
            changed = true;
          }
        }
        if (changed) db.prepare("UPDATE vehicles SET photos = ? WHERE id = ?").run(JSON.stringify(photos), vehicle.id);
      }
    })();

    // Original ist gesichert; aus dem oeffentlichen Ordner entfernen.
    fs.rmSync(file, { force: true });

    const largest = processed.variants
      .filter((v) => v.width === Math.max(...processed.variants.map((x) => x.width)))
      .reduce((min, v) => Math.min(min, v.bytes), Infinity);
    before += buffer.length;
    after += largest;
    console.log(`  #${row.id} ${path.basename(file)}: ${kb(buffer.length)} -> ${processed.variants.length} Varianten, größte Ansicht ab ${kb(largest)} (${processed.profile})`);
  }

  console.log(`\nFertig. Größte Ansicht gesamt: ${kb(before)} -> ${kb(after)}.`);
  console.log(`Originale liegen in ${path.join(backupDir, "uploads")}.`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
