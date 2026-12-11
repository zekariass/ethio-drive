-- Add asset column to traffic_sign_categories table
-- This allows categories to have an associated image/video asset

ALTER TABLE traffic_sign_categories
    ADD COLUMN asset JSONB;

-- Add comment
COMMENT ON COLUMN traffic_sign_categories.asset IS 'Asset (image/video) representing the category';
