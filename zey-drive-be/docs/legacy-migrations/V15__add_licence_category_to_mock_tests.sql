-- Add licence_category_id column to mock_tests table
-- This allows mock tests to be associated with specific licence categories

ALTER TABLE mock_tests 
ADD COLUMN licence_category_id BIGINT NOT NULL;

-- Add foreign key constraint
ALTER TABLE mock_tests 
ADD CONSTRAINT fk_mock_tests_licence_category 
FOREIGN KEY (licence_category_id) 
REFERENCES licence_categories(id);

-- Add index for better query performance
CREATE INDEX idx_mock_tests_licence_category ON mock_tests(licence_category_id);
