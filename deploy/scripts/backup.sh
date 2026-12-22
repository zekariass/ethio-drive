#!/usr/bin/env bash
# Daily database backup. Cron (see deploy/README.md):  0 2 * * * /opt/zeydrive/app/deploy/scripts/backup.sh >> /var/log/zeydrive-backup.log 2>&1
#
# 1. Dumps the database to deploy/backups/zeydrive-YYYY-MM-DD.sql.gz (refuses an empty or tiny dump).
# 2. Deletes local dumps older than KEEP_DAYS (default 14).
# 3. When OFFSITE_TARGET is set (an rclone remote such as "r2:zeydrive") it copies the dump there
#    and deletes off-server dumps older than OFFSITE_KEEP_DAYS (default 30). A backup that only lives on the
#    same server is not a backup, so without OFFSITE_TARGET the script prints a warning every run.
#
# Settings live in /opt/zeydrive/backup.env (OFFSITE_TARGET, OFFSITE_KEEP_DAYS, KEEP_DAYS, RCLONE_CONFIG);
# environment variables given on the command line win over the file.
set -euo pipefail

cd "$(dirname "$0")/.."

SETTINGS="${BACKUP_ENV:-/opt/zeydrive/backup.env}"
if [ -f "$SETTINGS" ]; then
  # keep values already present in the environment
  while IFS='=' read -r key value; do
    case "$key" in ''|\#*) continue ;; esac
    [ -z "${!key:-}" ] && export "$key=$value"
  done < "$SETTINGS"
fi

KEEP_DAYS="${KEEP_DAYS:-14}"
OFFSITE_KEEP_DAYS="${OFFSITE_KEEP_DAYS:-30}"
mkdir -p backups
FILE="backups/zeydrive-$(date +%F).sql.gz"

echo "$(date -Is) backup start"
docker compose exec -T db pg_dump -U zeydrive --no-owner zeydrive | gzip > "$FILE.tmp"
# Refuse an empty/truncated dump
[ "$(stat -c %s "$FILE.tmp")" -gt 1000 ] || { echo "backup too small, aborting"; rm -f "$FILE.tmp"; exit 1; }
mv "$FILE.tmp" "$FILE"

find backups -name 'zeydrive-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

if [ -n "${OFFSITE_TARGET:-}" ]; then
  rclone copy "$FILE" "$OFFSITE_TARGET"
  # only ever touch our own dump files, and only when they are old enough
  rclone delete "$OFFSITE_TARGET" --include 'zeydrive-*.sql.gz' --min-age "${OFFSITE_KEEP_DAYS}d"
  echo "off-server copy ok: $OFFSITE_TARGET/$(basename "$FILE") (keeping ${OFFSITE_KEEP_DAYS} days)"
else
  echo "WARNING: OFFSITE_TARGET is not set - this backup exists only on this server"
fi
echo "backup ok: $FILE ($(du -h "$FILE" | cut -f1)), local copies kept: $(ls backups/zeydrive-*.sql.gz | wc -l)"
