-- V8__add_licence_category_to_revision.sql
-- Add licence_category_id to revision_rounds and revision_sessions

-- Add licence_category_id to revision_rounds
ALTER TABLE revision_rounds 
ADD COLUMN licence_category_id BIGINT REFERENCES licence_categories(id);

CREATE INDEX idx_revision_rounds_licence_category ON revision_rounds(licence_category_id);

-- Add licence_category_id to revision_sessions
ALTER TABLE revision_sessions 
ADD COLUMN licence_category_id BIGINT REFERENCES licence_categories(id);

CREATE INDEX idx_revision_sessions_licence_category ON revision_sessions(licence_category_id);

-- Update unique constraint for revision_rounds to include licence_category_id
ALTER TABLE revision_rounds 
DROP CONSTRAINT IF EXISTS uk_user_jurisdiction_open;

ALTER TABLE revision_rounds 
ADD CONSTRAINT uk_user_jurisdiction_licence_open 
UNIQUE (user_id, jurisdiction_id, licence_category_id, closed_at);

-- Update index for revision_sessions to include licence_category
DROP INDEX IF EXISTS idx_revision_sessions_user_category_round_complete;

CREATE INDEX idx_revision_sessions_user_category_licence_round_complete 
ON revision_sessions(user_id, category_id, licence_category_id, round_id, is_complete);
