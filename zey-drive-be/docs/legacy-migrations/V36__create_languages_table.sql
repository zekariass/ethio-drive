-- Alter languages table to add missing columns if they don't exist
DO $$
BEGIN
    -- Add display_name column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'languages' AND column_name = 'display_name') THEN
        ALTER TABLE languages ADD COLUMN display_name VARCHAR(255);
    END IF;

    -- Add short_display_name column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'languages' AND column_name = 'short_display_name') THEN
        ALTER TABLE languages ADD COLUMN short_display_name VARCHAR(255);
    END IF;

    -- Add direction column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'languages' AND column_name = 'direction') THEN
        ALTER TABLE languages ADD COLUMN direction VARCHAR(3);
    END IF;

    -- Modify created_at to have default if it doesn't already
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'languages' AND column_name = 'created_at' 
               AND column_default IS NULL) THEN
        ALTER TABLE languages ALTER COLUMN created_at SET DEFAULT NOW();
    END IF;

    -- Modify updated_at to have default if it doesn't already
    IF EXISTS (SELECT 1 FROM information_schema.columns 
               WHERE table_name = 'languages' AND column_name = 'updated_at' 
               AND column_default IS NULL) THEN
        ALTER TABLE languages ALTER COLUMN updated_at SET DEFAULT NOW();
    END IF;
END $$;

-- Update existing rows to set default values for new columns
UPDATE languages SET display_name = name WHERE display_name IS NULL;
UPDATE languages SET direction = 'ltr' WHERE direction IS NULL;

-- Make display_name and direction NOT NULL after setting defaults
ALTER TABLE languages ALTER COLUMN display_name SET NOT NULL;
ALTER TABLE languages ALTER COLUMN direction SET NOT NULL;

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_languages_deleted_at ON languages(deleted_at);

-- Add comments
COMMENT ON TABLE languages IS 'Languages available in the system';
COMMENT ON COLUMN languages.code IS 'ISO 639-1 two-letter language code';
COMMENT ON COLUMN languages.name IS 'Internal name of the language';
COMMENT ON COLUMN languages.display_name IS 'Full display name for the language (e.g., "English", "العربية")';
COMMENT ON COLUMN languages.short_display_name IS 'Short/abbreviated display name (e.g., "EN", "AR")';
COMMENT ON COLUMN languages.direction IS 'Text direction: "ltr" for left-to-right, "rtl" for right-to-left';
COMMENT ON COLUMN languages.deleted_at IS 'Soft delete timestamp';

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_languages_updated_at ON languages;
CREATE TRIGGER trigger_update_languages_updated_at
    BEFORE UPDATE ON languages
    FOR EACH ROW
    EXECUTE FUNCTION update_languages_updated_at();
