#!/usr/bin/env bash
# Website + Backend auf den Server bringen (vom eigenen Rechner aus).
#
#   deploy/deploy.sh                  # Ziel aus deploy/deploy.local
#   deploy/deploy.sh deploy@1.2.3.4   # Ziel direkt angeben
#   deploy/deploy.sh --skip-checks    # ohne Typpruefung und Tests (nur im Notfall)
#   deploy/deploy.sh --upload-only    # nur Quelltext hochladen (Ersteinrichtung)
#
# Ablauf: Typpruefung + Tests lokal -> Quelltext per rsync auf den Server ->
# dort Images bauen und Container neu starten -> Erreichbarkeit pruefen.
# Daten (Datenbank, Uploads) liegen ausserhalb und werden nie angefasst.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
APP_DIR=/opt/ff-website
SKIP_CHECKS=0
UPLOAD_ONLY=0
HOST=""

for arg in "$@"; do
  case "$arg" in
    --skip-checks) SKIP_CHECKS=1 ;;
    --upload-only) UPLOAD_ONLY=1; SKIP_CHECKS=1 ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *) HOST="$arg" ;;
  esac
done

if [[ -z "$HOST" && -f "$ROOT/deploy/deploy.local" ]]; then
  # shellcheck disable=SC1091
  source "$ROOT/deploy/deploy.local"
  HOST="${DEPLOY_HOST:-}"
fi
if [[ -z "$HOST" ]]; then
  echo "Ziel fehlt: deploy/deploy.sh deploy@<server-ip>  (oder DEPLOY_HOST in deploy/deploy.local)" >&2
  exit 1
fi

cd "$ROOT"

if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  echo "Hinweis: Es gibt nicht committete Aenderungen - sie werden mit ausgeliefert."
fi

if [[ $SKIP_CHECKS -eq 0 ]]; then
  echo "==> Typpruefung und Tests"
  npm run --silent typecheck
  npm test --silent
fi

echo "==> Quelltext nach $HOST:$APP_DIR"
# --delete entfernt auf dem Server, was lokal geloescht wurde. Ausgeschlossene
# Pfade (z. B. deploy/.env auf dem Server) bleiben dabei unangetastet.
rsync -az --delete \
  --exclude=.git/ \
  --exclude=node_modules/ \
  --exclude=build/ \
  --exclude=coverage/ \
  --exclude=image-originals/ \
  --exclude=server/data/ \
  --exclude=server/.env \
  --exclude=deploy/.env \
  --exclude=deploy/deploy.local \
  --exclude='.env.local' \
  --exclude='.env.*.local' \
  --exclude=.claude/ \
  --exclude=.DS_Store \
  "$ROOT/" "$HOST:$APP_DIR/"

if [[ $UPLOAD_ONLY -eq 1 ]]; then
  echo "Hochgeladen (nicht gestartet)."
  exit 0
fi

echo "==> Bauen und starten"
ssh "$HOST" bash -s <<EOF
set -euo pipefail
cd $APP_DIR/deploy
if [[ ! -f .env ]]; then
  echo "deploy/.env fehlt auf dem Server - siehe DEPLOY.md, Abschnitt 3." >&2
  exit 1
fi
docker compose build --pull
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
docker compose ps
EOF

echo "==> Pruefen"
DOMAIN=$(ssh "$HOST" "grep -E '^DOMAIN=' $APP_DIR/deploy/.env | cut -d= -f2-")
ok=0
for _ in $(seq 1 20); do
  if curl -fsS -o /dev/null "https://$DOMAIN/health" && curl -fsS -o /dev/null "https://$DOMAIN/"; then
    ok=1
    break
  fi
  sleep 3
done
if [[ $ok -eq 1 ]]; then
  echo "Online: https://$DOMAIN"
else
  echo "https://$DOMAIN antwortet (noch) nicht. Zeigt der DNS-Eintrag schon auf den Server?" >&2
  echo "Logs: ssh $HOST 'cd $APP_DIR/deploy && docker compose logs --tail=100'" >&2
  exit 1
fi
