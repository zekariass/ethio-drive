-- Fix for Flyway checksum mismatch on migration V33
-- This happened because the migration file was modified after being applied

-- Option 1: Update the checksum in flyway_schema_history to match the new file
-- Run this if you want to keep the current database state and just update the checksum

UPDATE flyway_schema_history 
SET checksum = -2066067497 
WHERE version = '33';

-- Verify the update
SELECT version, description, checksum, success 
FROM flyway_schema_history 
WHERE version = '33';
