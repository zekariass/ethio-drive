-- Add free_mock_tests and mock_tests_taken columns to user_free_usage table if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_free_usage' AND column_name = 'free_mock_tests') THEN
        ALTER TABLE user_free_usage ADD COLUMN free_mock_tests INTEGER NOT NULL DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'user_free_usage' AND column_name = 'mock_tests_taken') THEN
        ALTER TABLE user_free_usage ADD COLUMN mock_tests_taken INTEGER NOT NULL DEFAULT 0;
    END IF;
END $$;

-- Add free_mock_tests column to free_usage_configs table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'free_usage_configs' AND column_name = 'free_mock_tests') THEN
        ALTER TABLE free_usage_configs ADD COLUMN free_mock_tests INTEGER NOT NULL DEFAULT 0;
    END IF;
END $$;

-- Add comments for documentation
COMMENT ON COLUMN user_free_usage.free_mock_tests IS 'Number of free mock tests allowed for this user';
COMMENT ON COLUMN user_free_usage.mock_tests_taken IS 'Number of mock tests taken by this user';
COMMENT ON COLUMN free_usage_configs.free_mock_tests IS 'Default number of free mock tests for this jurisdiction';
