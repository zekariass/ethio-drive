-- Add main_language_code column to countries table
ALTER TABLE countries ADD COLUMN IF NOT EXISTS main_language_code VARCHAR(10);
