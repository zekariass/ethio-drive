#!/usr/bin/env bash
# Proves a backup can be restored: loads it into a throw-away database (zeydrive_restore_test), prints row counts,
# then drops that database. The live database is never touched.
#   bash deploy/scripts/restore-test.sh                       # newest backup in deploy/backups
#   bash deploy/scripts/restore-test.sh backups/zeydrive-2026-12-22.sql.gz
set -euo pipefail

cd "$(dirname "$0")/.."
FILE="${1:-$(ls -1t backups/zeydrive-*.sql.gz | head -1)}"
[ -f "$FILE" ] || { echo "no backup file found"; exit 1; }
echo "restoring $FILE into zeydrive_restore_test ..."

PSQL=(docker compose exec -T db psql -U zeydrive -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS zeydrive_restore_test" -c "CREATE DATABASE zeydrive_restore_test" >/dev/null
trap '"${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS zeydrive_restore_test" >/dev/null' EXIT

gunzip -c "$FILE" | "${PSQL[@]}" -q -d zeydrive_restore_test >/dev/null

"${PSQL[@]}" -d zeydrive_restore_test -At -F ' = ' -c "
  select 'users', count(*) from users
  union all select 'payments', count(*) from payments
  union all select 'questions', count(*) from questions
  union all select 'book_sections', count(*) from book_sections
  union all select 'content_releases', count(*) from content_releases
  union all select 'flyway migrations', count(*) from flyway_schema_history"
echo "restore test OK (temporary database dropped)"
