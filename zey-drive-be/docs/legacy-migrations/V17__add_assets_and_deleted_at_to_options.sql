-- Add assets and deleted_at columns to options table
ALTER TABLE options
    ADD COLUMN IF NOT EXISTS assets jsonb,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Add index on deleted_at for soft delete queries
CREATE INDEX IF NOT EXISTS idx_options_deleted_at ON options(deleted_at);

-- Add comments
COMMENT ON COLUMN options.assets IS 'JSONB array of asset metadata: [{url, alt, order, type, caption, size, filename, contentType, uploadedAt}]';
COMMENT ON COLUMN options.deleted_at IS 'Soft delete timestamp';
