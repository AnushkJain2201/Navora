#!/usr/bin/env bash
# Restore the Navora database from a backup made by backup.sh.
# WARNING: this REPLACES the current database with the backup.
# Usage:  ./deploy/restore.sh /path/to/db-2026-12-08_021500.sql.gz
set -euo pipefail

cd "$(dirname "$0")"

FILE="${1:-}"
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "Usage: $0 <db-backup.sql.gz>" >&2; exit 1; }
[ -f .env ] || { echo "ERROR: deploy/.env not found." >&2; exit 1; }

POSTGRES_USER=$(grep '^POSTGRES_USER=' .env | cut -d= -f2-)
POSTGRES_DB=$(grep '^POSTGRES_DB=' .env | cut -d= -f2-)
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

echo "This will DELETE the current '$POSTGRES_DB' database and replace it with:"
echo "  $FILE"
read -r -p "Type 'yes' to continue: " ANSWER
[ "$ANSWER" = "yes" ] || { echo "Cancelled."; exit 1; }

echo "==> Stopping the apps that use the database"
$COMPOSE stop backend ai-service

echo "==> Recreating the database"
$COMPOSE exec -T postgres psql -U "$POSTGRES_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\" WITH (FORCE);" \
  -c "CREATE DATABASE \"$POSTGRES_DB\";"

echo "==> Loading the backup"
gunzip -c "$FILE" | $COMPOSE exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" > /dev/null

echo "==> Starting the apps again"
$COMPOSE start backend ai-service

echo "Restore complete. Photos are restored separately from the photos-*.tar.gz archive."
