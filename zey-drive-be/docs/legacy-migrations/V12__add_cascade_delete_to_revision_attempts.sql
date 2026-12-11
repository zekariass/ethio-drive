-- Migration V12: Add CASCADE DELETE to revision_attempts foreign key
-- This allows automatic deletion of attempts when a session is deleted

-- Drop the existing foreign key constraint
ALTER TABLE revision_attempts
DROP CONSTRAINT IF EXISTS revision_attempts_session_id_fkey;

-- Re-add the foreign key constraint with ON DELETE CASCADE
ALTER TABLE revision_attempts
ADD CONSTRAINT revision_attempts_session_id_fkey
    FOREIGN KEY (session_id)
    REFERENCES revision_sessions(id)
    ON DELETE CASCADE;
