-- Add licence_category_id to mock_test_configs table
-- This allows mock test configurations to be specific to licence categories

-- Add the licence_category_id column (nullable initially for existing data)
ALTER TABLE mock_test_configs 
ADD COLUMN licence_category_id BIGINT;

-- Add foreign key constraint
ALTER TABLE mock_test_configs
ADD CONSTRAINT fk_mock_test_configs_licence_category 
FOREIGN KEY (licence_category_id) REFERENCES licence_categories(id) ON DELETE CASCADE;

-- Create index for licence_category_id
CREATE INDEX idx_mock_test_configs_licence_category ON mock_test_configs(licence_category_id);

-- Drop the old unique constraint on jurisdiction_id
ALTER TABLE mock_test_configs DROP CONSTRAINT IF EXISTS mock_test_configs_jurisdiction_id_key;

-- Add new unique constraint for jurisdiction_id and licence_category_id combination
ALTER TABLE mock_test_configs 
ADD CONSTRAINT uk_jurisdiction_licence_category UNIQUE (jurisdiction_id, licence_category_id);

-- Add comment
COMMENT ON COLUMN mock_test_configs.licence_category_id IS 'Licence category for which this mock test configuration applies';
