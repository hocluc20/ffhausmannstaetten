/**
 * Konsistente Sicherung der Datenbank (auch waehrend der Server laeuft).
 *
 *   npm run backup
 *
 * Legt data/backups/db-<Zeitstempel>.sqlite an und behaelt die letzten
 * FF_BACKUP_KEEP (Standard 30) Sicherungen. Fuer regelmaessige Sicherungen
 * per cron/systemd-Timer aufrufen, z. B. taeglich. Die Uploads liegen als
 * Dateien unter data/uploads und werden mit dem uebrigen data/-Ordner
 * gesichert (z. B. rsync/restic auf einen anderen Rechner).
 */
const fs = require("fs");
const path = require("path");
const { db, DATA_DIR } = require("../db");

const KEEP = Number(process.env.FF_BACKUP_KEEP || 30);
const dir = path.join(DATA_DIR, "backups");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = path.join(dir, `db-${stamp}.sqlite`);

db.backup(target)
  .then(() => {
    fs.chmodSync(target, 0o600);
    const old = fs.readdirSync(dir).filter((name) => /^db-.*\.sqlite$/.test(name)).sort().reverse().slice(KEEP);
    for (const name of old) fs.rmSync(path.join(dir, name), { force: true });
    console.log(`Sicherung: ${target}${old.length ? ` (${old.length} alte entfernt)` : ""}`);
  })
  .catch((error) => {
    console.error(`Sicherung fehlgeschlagen: ${error.message}`);
    process.exit(1);
  });
