-- Migration to refactor explanation from Question to separate Explanation entity

-- Step 1: Create explanations table
CREATE TABLE IF NOT EXISTS explanations (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    translations JSONB,
    assets JSONB,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_explanations_question ON explanations(question_id);
CREATE INDEX IF NOT EXISTS idx_explanations_deleted_at ON explanations(deleted_at);

-- Step 2: Migrate existing explanation data from questions to explanations table
-- Only migrate if explanation column exists and is not null
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'questions' AND column_name = 'explanation'
    ) THEN
        INSERT INTO explanations (question_id, text, created_at, updated_at)
        SELECT 
            id as question_id,
            explanation as text,
            NOW() as created_at,
            NOW() as updated_at
        FROM questions
        WHERE explanation IS NOT NULL 
          AND NOT EXISTS (
            SELECT 1 FROM explanations e WHERE e.question_id = questions.id
          );
    END IF;
END $$;

-- Step 3: Remove explanation column from questions table if it exists
ALTER TABLE questions DROP COLUMN IF EXISTS explanation;

-- Step 4: Add comments for documentation
COMMENT ON TABLE explanations IS 'Stores detailed explanations for questions with support for translations and assets';
COMMENT ON COLUMN explanations.assets IS 'JSONB array storing asset metadata: [{url, alt, order, type, caption, size, filename, contentType, uploadedAt}]';
