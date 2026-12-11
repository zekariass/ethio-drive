-- V10: Add is_default field to licence_categories table
-- This migration adds a boolean field to mark one licence category as default per jurisdiction

-- Add is_default column with default value false
ALTER TABLE licence_categories
ADD COLUMN is_default BOOLEAN NOT NULL DEFAULT false;

-- Create index on is_default for query performance
CREATE INDEX idx_licence_categories_is_default ON licence_categories(is_default);

-- Create partial unique index to enforce only one default licence category per jurisdiction
-- This allows multiple false values but only one true value per jurisdiction
CREATE UNIQUE INDEX uk_jurisdiction_default_licence 
ON licence_categories(jurisdiction_id) 
WHERE is_default = true;

-- Set the first licence category for each jurisdiction as default (if any exist)
WITH first_licence_per_jurisdiction AS (
    SELECT DISTINCT ON (jurisdiction_id) 
        id, 
        jurisdiction_id
    FROM licence_categories
    ORDER BY jurisdiction_id, id
)
UPDATE licence_categories lc
SET is_default = true
FROM first_licence_per_jurisdiction flpj
WHERE lc.id = flpj.id;

-- Add comment to column
COMMENT ON COLUMN licence_categories.is_default IS 'Indicates if this is the default licence category for the jurisdiction. Only one can be true per jurisdiction.';
