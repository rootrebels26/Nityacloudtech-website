#!/usr/bin/env bash
# Nightly backup: MySQL dump + private uploads, 14-day rotation.
# Install:  sudo install -m 750 deploy/backup.sh /usr/local/bin/nct-backup
# Cron:     0 2 * * * /usr/local/bin/nct-backup >> /var/log/nct/backup.log 2>&1
set -Eeuo pipefail

APP_DIR="/home/nct/app"
ENV_FILE="$APP_DIR/backend/.env"
BACKUP_DIR="/home/nct/backups"
RETENTION_DAYS=14
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a

: "${DB_HOST:?DB_HOST missing in .env}"
: "${DB_USER:?DB_USER missing in .env}"
: "${DB_NAME:?DB_NAME missing in .env}"

echo "[$(date -Is)] starting backup"

mysqldump \
  --host="$DB_HOST" \
  --user="$DB_USER" \
  --password="$DB_PASSWORD" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  "$DB_NAME" | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

if [ -d "$APP_DIR/backend/uploads" ]; then
  tar -czf "$BACKUP_DIR/uploads-$STAMP.tar.gz" -C "$APP_DIR/backend" uploads
fi

# Verify the dump is not empty before trusting it
if [ ! -s "$BACKUP_DIR/db-$STAMP.sql.gz" ]; then
  echo "[$(date -Is)] ERROR: empty dump, aborting" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'db-*.sql.gz' -type f -mtime "+$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -name 'uploads-*.tar.gz' -type f -mtime "+$RETENTION_DAYS" -delete

echo "[$(date -Is)] backup complete: $(du -h "$BACKUP_DIR/db-$STAMP.sql.gz" | cut -f1)"
