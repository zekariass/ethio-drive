-- Fix Flyway migration V25 issue
-- Run this script manually to fix the migration state

-- Option 1: Delete the failed migration record from Flyway history
-- This allows the migration to run again with the updated IF NOT EXISTS checks
DELETE FROM flyway_schema_history WHERE version = '25';

-- Option 2: If you want to manually mark the migration as successful
-- (Use this if the columns already exist and you just want to mark it as done)
-- DELETE FROM flyway_schema_history WHERE version = '25';
-- INSERT INTO flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success)
-- VALUES (
--     (SELECT COALESCE(MAX(installed_rank), 0) + 1 FROM flyway_schema_history),
--     '25',
--     'add mock tests to free usage',
--     'SQL',
--     'V25__add_mock_tests_to_free_usage.sql',
--     NULL,
--     'habeshadrive',
--     NOW(),
--     0,
--     true
-- );
