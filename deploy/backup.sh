#!/usr/bin/env bash
# Taegliche Sicherung auf dem Server (laeuft als root per systemd-Timer ff-backup).
#
#  1. Konsistente Kopie der Datenbank im laufenden Betrieb (npm run backup,
#     liegt dann in data/backups/, die letzten 30 bleiben).
#  2. Archiv aus dieser Kopie + Uploads + Original-Bildern nach
#     /var/backups/ff-website/ (die letzten 14 bleiben).
#
# Die Archive liegen auf demselben Server. Gegen einen Totalausfall: mit
# deploy/pull-backup.sh regelmaessig auf einen anderen Rechner holen und
# die Snapshots im netcup-SCP nutzen (siehe DEPLOY.md).
set -euo pipefail

APP_DIR=/opt/ff-website
DATA_DIR=/var/lib/ff-website/data
BACKUP_DIR=/var/backups/ff-website
KEEP_ARCHIVES=14

cd "$APP_DIR/deploy"
docker compose exec -T api node src/cli/backup.js

latest=$(ls -1t "$DATA_DIR"/backups/db-*.sqlite | head -n 1)
sqlite3 "$latest" "PRAGMA integrity_check;" | grep -qx ok || {
  echo "Sicherung $latest ist beschaedigt." >&2
  exit 1
}

dirs=()
for d in uploads masters; do [[ -d "$DATA_DIR/$d" ]] && dirs+=("$d"); done

archive="$BACKUP_DIR/ff-data-$(date +%Y-%m-%d_%H%M).tar.gz"
tar -czf "$archive" \
  -C "$DATA_DIR" "${dirs[@]}" \
  -C "$DATA_DIR/backups" "$(basename "$latest")" \
  --transform "s|^$(basename "$latest")$|ffhausmannstaetten.sqlite|"
chgrp deploy "$archive"
chmod 640 "$archive"

ls -1t "$BACKUP_DIR"/ff-data-*.tar.gz | tail -n +$((KEEP_ARCHIVES + 1)) | xargs -r rm -f
echo "Archiv: $archive ($(du -h "$archive" | cut -f1))"
