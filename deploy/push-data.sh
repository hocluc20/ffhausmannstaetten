#!/usr/bin/env bash
# Einmalig: lokale Inhalte (server/data) auf den Server uebertragen.
#
#   deploy/push-data.sh [deploy@<server-ip>] [--force]
#
# Uebertragen werden: Datenbank (konsistente Kopie, inkl. Konten und 2FA-Hash),
# hochgeladene Bilder (uploads/) und Original-Bilder (masters/).
# NICHT uebertragen: lokale Sicherungen und server/data/initial-admin.txt.
#
# Schutz: Gibt es auf dem Server schon eine Datenbank, bricht das Skript ab -
# sonst wuerden dort gepflegte Inhalte ueberschrieben. Mit --force wird die
# Server-Datenbank vorher gesichert und dann ersetzt.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
APP_DIR=/opt/ff-website
LOCAL_DATA="$ROOT/server/data"
FORCE=0
HOST=""

for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    *) HOST="$arg" ;;
  esac
done
if [[ -z "$HOST" && -f "$ROOT/deploy/deploy.local" ]]; then
  # shellcheck disable=SC1091
  source "$ROOT/deploy/deploy.local"
  HOST="${DEPLOY_HOST:-}"
fi
[[ -n "$HOST" ]] || { echo "Ziel fehlt: deploy/push-data.sh deploy@<server-ip>" >&2; exit 1; }
[[ -f "$LOCAL_DATA/ffhausmannstaetten.sqlite" ]] || { echo "Keine lokale Datenbank in $LOCAL_DATA" >&2; exit 1; }

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

echo "==> Konsistente Kopie der lokalen Datenbank"
# better-sqlite3 aus dem Backend nutzen: funktioniert auch, wenn der lokale
# Server gerade laeuft (WAL-Modus).
(cd "$ROOT/server" && node -e '
  const Database = require("better-sqlite3");
  const db = new Database(process.argv[1], { readonly: true, fileMustExist: true });
  db.backup(process.argv[2]).then(() => db.close()).catch((e) => { console.error(e.message); process.exit(1); });
' "$LOCAL_DATA/ffhausmannstaetten.sqlite" "$STAGE/ffhausmannstaetten.sqlite")
for d in uploads masters; do
  [[ -d "$LOCAL_DATA/$d" ]] && cp -R "$LOCAL_DATA/$d" "$STAGE/$d"
done
du -sh "$STAGE"

echo "==> Uebertragen nach $HOST"
ssh "$HOST" "rm -rf ~/ff-import && mkdir -p ~/ff-import"
rsync -az "$STAGE/" "$HOST:ff-import/"

echo "==> Auf dem Server einspielen"
ssh "$HOST" FORCE=$FORCE bash -s <<'EOF'
set -euo pipefail
cd /opt/ff-website/deploy
[[ -f .env ]] || { echo "deploy/.env fehlt - erst DEPLOY.md Abschnitt 3." >&2; exit 1; }
# Backend in jedem Fall wieder starten, auch wenn unten etwas schiefgeht.
trap 'rm -rf "$HOME/ff-import"; docker compose up -d api >/dev/null 2>&1 || true' EXIT
docker compose build api >/dev/null
# Ein Wegwerf-Container (als root) kopiert die Daten ins Datenverzeichnis und
# gibt sie dem Benutzer "node", unter dem das Backend laeuft.
docker compose stop api >/dev/null 2>&1 || true
docker compose run --rm --no-deps --user root -e FORCE="$FORCE" \
  -v "$HOME/ff-import:/import:ro" --entrypoint sh api -c '
    set -e
    if [ -f /app/data/ffhausmannstaetten.sqlite ]; then
      if [ "$FORCE" != 1 ]; then
        echo "Auf dem Server gibt es schon eine Datenbank - abgebrochen (mit --force ersetzen)." >&2
        exit 3
      fi
      keep="/app/data/backups/vor-import-$(date +%Y%m%d-%H%M%S)"
      mkdir -p "$keep"
      cp /app/data/ffhausmannstaetten.sqlite* "$keep/"
      rm -f /app/data/ffhausmannstaetten.sqlite-wal /app/data/ffhausmannstaetten.sqlite-shm
    fi
    cp -a /import/. /app/data/
    chown -R node:node /app/data
    echo "Daten eingespielt."
  '
EOF
echo "Fertig. Die Zugangsdaten sind dieselben wie lokal (Datei initial-admin.txt bleibt auf diesem Rechner)."
