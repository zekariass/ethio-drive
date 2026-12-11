-- Create mock_test_configs table
CREATE TABLE mock_test_configs (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL UNIQUE REFERENCES jurisdictions(id) ON DELETE CASCADE,
    total_questions INTEGER NOT NULL DEFAULT 50,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    pass_percentage INTEGER NOT NULL DEFAULT 86,
    pass_mark INTEGER NOT NULL DEFAULT 43,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_mock_test_configs_jurisdiction ON mock_test_configs(jurisdiction_id);
CREATE INDEX idx_mock_test_configs_active ON mock_test_configs(active);

-- Add comments
COMMENT ON TABLE mock_test_configs IS 'Mock test configuration per jurisdiction defining test parameters';
COMMENT ON COLUMN mock_test_configs.total_questions IS 'Total number of questions in the mock test';
COMMENT ON COLUMN mock_test_configs.duration_minutes IS 'Time limit for completing the test in minutes';
COMMENT ON COLUMN mock_test_configs.pass_percentage IS 'Percentage required to pass the test';
COMMENT ON COLUMN mock_test_configs.pass_mark IS 'Number of correct answers required to pass';
