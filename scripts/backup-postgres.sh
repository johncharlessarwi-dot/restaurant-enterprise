#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
TMP_FILE="$BACKUP_DIR/.restaurant-rms-$STAMP.dump.tmp"
FINAL_FILE="$BACKUP_DIR/restaurant-rms-$STAMP.dump.gz"
trap 'rm -f "$TMP_FILE"' EXIT

pg_dump --no-owner --no-acl --format=custom "$DATABASE_URL" --file="$TMP_FILE"
gzip -c "$TMP_FILE" > "$FINAL_FILE"
sha256sum "$FINAL_FILE" > "$FINAL_FILE.sha256"
find "$BACKUP_DIR" -type f -name 'restaurant-rms-*.dump.gz*' -mtime "+$RETENTION_DAYS" -delete

if [[ -n "${BACKUP_RSYNC_TARGET:-}" ]]; then
  rsync -a --protect-args "$FINAL_FILE" "$FINAL_FILE.sha256" "$BACKUP_RSYNC_TARGET/"
fi
printf 'Backup created: %s\n' "$FINAL_FILE"
