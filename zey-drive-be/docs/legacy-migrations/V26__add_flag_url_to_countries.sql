-- Add flag_url column to countries table
ALTER TABLE countries ADD COLUMN IF NOT EXISTS flag_url VARCHAR(255);
