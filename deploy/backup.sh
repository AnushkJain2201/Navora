#!/usr/bin/env bash
# Navora backup: dumps the database and archives the uploaded photos.
# Run by hand or from cron:  ./deploy/backup.sh
set -euo pipefail

cd "$(dirname "$0")"

[ -f .env ] || { echo "ERROR: deploy/.env not found." >&2; exit 1; }

# Read only the two values we need (safer than sourcing the whole file).
POSTGRES_USER=$(grep '^POSTGRES_USER=' .env | cut -d= -f2-)
POSTGRES_DB=$(grep '^POSTGRES_DB=' .env | cut -d= -f2-)

BACKUP_DIR="${BACKUP_DIR:-$HOME/navora-backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP=$(date +%Y-%m-%d_%H%M%S)
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

mkdir -p "$BACKUP_DIR"

echo "==> Dumping database to $BACKUP_DIR/db-$STAMP.sql.gz"
# Write to a temporary name first, so a failed dump never looks like a good backup.
$COMPOSE exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges \
  | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz.tmp"
mv "$BACKUP_DIR/db-$STAMP.sql.gz.tmp" "$BACKUP_DIR/db-$STAMP.sql.gz"

echo "==> Archiving photos to $BACKUP_DIR/photos-$STAMP.tar.gz"
# Compose names the volume <project>_<volume>; the project is "navora-prod".
docker run --rm \
  -v navora-prod_rustfs-data:/data:ro \
  -v "$BACKUP_DIR":/backup \
  alpine tar czf "/backup/photos-$STAMP.tar.gz" -C /data .

echo "==> Removing backups older than $KEEP_DAYS days"
find "$BACKUP_DIR" -maxdepth 1 \( -name 'db-*.sql.gz' -o -name 'photos-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete

echo "==> Done. Current backups:"
ls -lh "$BACKUP_DIR"
