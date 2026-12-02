#!/usr/bin/env bash
# Sicherungen vom Server auf diesen Rechner holen (zweiter Ort gegen Totalausfall).
#
#   deploy/pull-backup.sh [deploy@<server-ip>] [zielordner]
#
# Standard-Zielordner: ~/ff-website-backups. Holt nur neue Archive.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
HOST="${1:-}"
TARGET="${2:-$HOME/ff-website-backups}"
if [[ -z "$HOST" && -f "$ROOT/deploy/deploy.local" ]]; then
  # shellcheck disable=SC1091
  source "$ROOT/deploy/deploy.local"
  HOST="${DEPLOY_HOST:-}"
fi
[[ -n "$HOST" ]] || { echo "Ziel fehlt: deploy/pull-backup.sh deploy@<server-ip>" >&2; exit 1; }

mkdir -p "$TARGET"
chmod 700 "$TARGET"
rsync -a --ignore-existing --include="ff-data-*.tar.gz" --exclude="*" "$HOST:/var/backups/ff-website/" "$TARGET/"
echo "Sicherungen in $TARGET:"
ls -1t "$TARGET" | head -n 5
