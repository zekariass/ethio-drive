-- Create user_languages table if it doesn't exist, or alter if it does
DO $$
BEGIN
    -- Create table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables 
                   WHERE table_name = 'user_languages') THEN
        CREATE TABLE user_languages (
            id BIGSERIAL PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
            language_id BIGINT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ,
            CONSTRAINT uk_user_jurisdiction_language UNIQUE (user_id, jurisdiction_id, language_id)
        );
    END IF;

    -- Ensure created_at has default and is NOT NULL
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'user_languages' AND column_name = 'created_at' 
               AND column_default IS NULL) THEN
        ALTER TABLE user_languages ALTER COLUMN created_at SET DEFAULT NOW();
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'user_languages' AND column_name = 'created_at' 
               AND is_nullable = 'YES') THEN
        ALTER TABLE user_languages ALTER COLUMN created_at SET NOT NULL;
    END IF;

    -- Make updated_at nullable and remove default
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'user_languages' AND column_name = 'updated_at' 
               AND is_nullable = 'NO') THEN
        ALTER TABLE user_languages ALTER COLUMN updated_at DROP NOT NULL;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'user_languages' AND column_name = 'updated_at' 
               AND column_default IS NOT NULL) THEN
        ALTER TABLE user_languages ALTER COLUMN updated_at DROP DEFAULT;
    END IF;
END $$;

-- Create indexes for user_languages
CREATE INDEX IF NOT EXISTS idx_user_languages_user ON user_languages(user_id);
CREATE INDEX IF NOT EXISTS idx_user_languages_jurisdiction ON user_languages(jurisdiction_id);
CREATE INDEX IF NOT EXISTS idx_user_languages_language ON user_languages(language_id);
CREATE INDEX IF NOT EXISTS idx_user_languages_user_jurisdiction ON user_languages(user_id, jurisdiction_id);

-- Add comments
COMMENT ON TABLE user_languages IS 'Languages selected by users for each jurisdiction';
COMMENT ON COLUMN user_languages.user_id IS 'Reference to the user';
COMMENT ON COLUMN user_languages.jurisdiction_id IS 'Reference to the jurisdiction';
COMMENT ON COLUMN user_languages.language_id IS 'Reference to the language';

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_user_languages_updated_at ON user_languages;
CREATE TRIGGER trigger_update_user_languages_updated_at
    BEFORE UPDATE ON user_languages
    FOR EACH ROW
    EXECUTE FUNCTION update_user_languages_updated_at();
