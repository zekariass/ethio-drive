-- Fix Flyway checksum mismatch for V36, V37, and V38 migrations
-- This updates the checksum in the flyway_schema_history table to match the new migration files

-- Option 1: Set checksums to NULL (Flyway will recalculate on next run)
UPDATE flyway_schema_history SET checksum = NULL WHERE version IN ('36', '37', '38');

-- Option 2: Delete the entries and let Flyway re-run them (safe since migrations are idempotent)
-- DELETE FROM flyway_schema_history WHERE version IN ('36', '37', '38');

-- After running one of the above, restart your Spring Boot application
