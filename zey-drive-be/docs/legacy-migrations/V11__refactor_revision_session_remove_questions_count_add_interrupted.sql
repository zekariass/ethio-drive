-- V11: Refactor revision_sessions table
-- Remove questions_count column (treating whole questions as single session)
-- Add interrupted column to track if session was interrupted by restart

-- Add interrupted column with default value false
ALTER TABLE revision_sessions
ADD COLUMN interrupted BOOLEAN NOT NULL DEFAULT false;

-- Create index on interrupted for query performance
CREATE INDEX idx_revision_sessions_interrupted ON revision_sessions(interrupted);

-- Drop questions_count column (no longer needed)
ALTER TABLE revision_sessions
DROP COLUMN IF EXISTS questions_count;

-- Add comment to column
COMMENT ON COLUMN revision_sessions.interrupted IS 'Indicates if this session was interrupted when user restarted (restart=true). Set to true for old sessions when new session created.';
