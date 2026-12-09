#!/usr/bin/env bash
# Navora production deploy: pull the newest images and restart only what changed.
# Run from anywhere:  ./deploy/deploy.sh
set -euo pipefail

# Move to the folder this script lives in, so it works from any directory.
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  echo "ERROR: deploy/.env not found. Copy .env.prod.example to .env and fill it in." >&2
  exit 1
fi

COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

echo "==> Checking configuration"
$COMPOSE config --quiet

echo "==> Pulling images"
$COMPOSE pull

echo "==> Starting services"
$COMPOSE up -d --remove-orphans

echo "==> Status"
$COMPOSE ps

# Remove only old, unused image layers (never volumes, so your data is safe).
docker image prune -f >/dev/null

echo "Done."
