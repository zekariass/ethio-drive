-- Remove attempt_count column from revision_attempts table
-- This removes the maximum attempts restriction allowing unlimited retries

ALTER TABLE revision_attempts DROP COLUMN IF EXISTS attempt_count;
