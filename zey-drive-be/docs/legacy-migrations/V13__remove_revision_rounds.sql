-- V13__remove_revision_rounds.sql
-- Remove revision_rounds table and update revision_sessions and revision_attempts

-- Drop foreign key constraints first
ALTER TABLE revision_sessions DROP CONSTRAINT IF EXISTS revision_sessions_round_id_fkey;
ALTER TABLE revision_attempts DROP CONSTRAINT IF EXISTS revision_attempts_round_id_fkey;

-- Drop round_id columns from revision_sessions
ALTER TABLE revision_sessions DROP COLUMN IF EXISTS round_id;

-- Drop round_id column from revision_attempts
ALTER TABLE revision_attempts DROP COLUMN IF EXISTS round_id;

-- Drop indexes related to round_id
DROP INDEX IF EXISTS idx_revision_sessions_round;
DROP INDEX IF EXISTS idx_revision_sessions_user_category_licence_round_complete;

-- Create new index without round_id
CREATE INDEX idx_revision_sessions_user_category_licence_complete 
ON revision_sessions(user_id, category_id, licence_category_id, is_complete);

-- Drop the revision_rounds table
DROP TABLE IF EXISTS revision_rounds;
