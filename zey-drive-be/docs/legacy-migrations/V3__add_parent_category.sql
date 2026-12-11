-- V3__add_parent_category.sql
-- Add parent_category_id to categories table for nested categories

ALTER TABLE categories
ADD COLUMN parent_category_id BIGINT REFERENCES categories(id);

CREATE INDEX idx_categories_parent ON categories(parent_category_id);

-- Add comment for clarity
COMMENT ON COLUMN categories.parent_category_id IS 'Reference to parent category for nested categories. NULL for top-level categories.';
