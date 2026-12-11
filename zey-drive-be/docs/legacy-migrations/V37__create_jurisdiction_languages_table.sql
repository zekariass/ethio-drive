-- Create jurisdiction_languages table if it doesn't exist, or alter if it does
DO $$
BEGIN
    -- Create table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables 
                   WHERE table_name = 'jurisdiction_languages') THEN
        CREATE TABLE jurisdiction_languages (
            id BIGSERIAL PRIMARY KEY,
            jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
            language_id BIGINT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
            is_primary BOOLEAN NOT NULL DEFAULT FALSE,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            is_public BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ,
            CONSTRAINT uk_jurisdiction_language UNIQUE (jurisdiction_id, language_id)
        );
    END IF;

    -- Add columns if they don't exist (in case table was created by Hibernate)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'jurisdiction_languages' AND column_name = 'is_primary') THEN
        ALTER TABLE jurisdiction_languages ADD COLUMN is_primary BOOLEAN NOT NULL DEFAULT FALSE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'jurisdiction_languages' AND column_name = 'is_active') THEN
        ALTER TABLE jurisdiction_languages ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'jurisdiction_languages' AND column_name = 'is_public') THEN
        ALTER TABLE jurisdiction_languages ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT FALSE;
    END IF;

    -- Ensure created_at has default and is NOT NULL
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'jurisdiction_languages' AND column_name = 'created_at' 
               AND column_default IS NULL) THEN
        ALTER TABLE jurisdiction_languages ALTER COLUMN created_at SET DEFAULT NOW();
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'jurisdiction_languages' AND column_name = 'created_at' 
               AND is_nullable = 'YES') THEN
        ALTER TABLE jurisdiction_languages ALTER COLUMN created_at SET NOT NULL;
    END IF;

    -- Make updated_at nullable and remove default
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'jurisdiction_languages' AND column_name = 'updated_at' 
               AND is_nullable = 'NO') THEN
        ALTER TABLE jurisdiction_languages ALTER COLUMN updated_at DROP NOT NULL;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'jurisdiction_languages' AND column_name = 'updated_at' 
               AND column_default IS NOT NULL) THEN
        ALTER TABLE jurisdiction_languages ALTER COLUMN updated_at DROP DEFAULT;
    END IF;
END $$;

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_jurisdiction ON jurisdiction_languages(jurisdiction_id);
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_language ON jurisdiction_languages(language_id);
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_primary ON jurisdiction_languages(jurisdiction_id, is_primary) WHERE is_primary = TRUE;
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_active ON jurisdiction_languages(is_active);
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_public ON jurisdiction_languages(is_public);

-- Add comments
COMMENT ON TABLE jurisdiction_languages IS 'Languages available for each jurisdiction';
COMMENT ON COLUMN jurisdiction_languages.is_primary IS 'Indicates if this is the primary language for the jurisdiction (only one per jurisdiction)';
COMMENT ON COLUMN jurisdiction_languages.is_active IS 'Indicates if this language is currently active for the jurisdiction';
COMMENT ON COLUMN jurisdiction_languages.is_public IS 'Indicates if this language is publicly visible for the jurisdiction';

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_jurisdiction_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_jurisdiction_languages_updated_at ON jurisdiction_languages;
CREATE TRIGGER trigger_update_jurisdiction_languages_updated_at
    BEFORE UPDATE ON jurisdiction_languages
    FOR EACH ROW
    EXECUTE FUNCTION update_jurisdiction_languages_updated_at();
