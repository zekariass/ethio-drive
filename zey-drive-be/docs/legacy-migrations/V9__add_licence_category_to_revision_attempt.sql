-- V9: Add licence_category_id to revision_attempts table

-- Add licence_category_id column to revision_attempts
ALTER TABLE revision_attempts
    ADD COLUMN licence_category_id BIGINT;

-- Add foreign key constraint
ALTER TABLE revision_attempts
    ADD CONSTRAINT fk_revision_attempts_licence_category
        FOREIGN KEY (licence_category_id)
            REFERENCES licence_categories(id);

-- Add index for licence_category_id
CREATE INDEX idx_revision_attempts_licence_category
    ON revision_attempts(licence_category_id);

-- Update composite index to include licence_category_id
CREATE INDEX idx_revision_attempts_user_question_licence
    ON revision_attempts(user_id, question_id, licence_category_id);

-- Add index for session and licence category combination
CREATE INDEX idx_revision_attempts_session_licence
    ON revision_attempts(session_id, licence_category_id);
