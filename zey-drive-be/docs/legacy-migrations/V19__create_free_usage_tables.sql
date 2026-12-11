-- ============================================
-- Free Usage Configuration and Tracking
-- ============================================

-- Free usage configuration per jurisdiction
CREATE TABLE free_usage_configs (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    free_days INTEGER NOT NULL DEFAULT 0,
    free_questions INTEGER NOT NULL DEFAULT 5,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_jurisdiction_free_config UNIQUE(jurisdiction_id)
);

CREATE INDEX idx_free_usage_configs_jurisdiction ON free_usage_configs(jurisdiction_id);

-- User free usage tracking
CREATE TABLE user_free_usage (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    free_days INTEGER NOT NULL DEFAULT 7,
    days_used INTEGER NOT NULL DEFAULT 0,
    free_questions INTEGER NOT NULL DEFAULT 50,
    questions_answered INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_jurisdiction_free_usage UNIQUE(user_id, jurisdiction_id)
);

CREATE INDEX idx_user_free_usage_user ON user_free_usage(user_id);
CREATE INDEX idx_user_free_usage_jurisdiction ON user_free_usage(jurisdiction_id);
CREATE INDEX idx_user_free_usage_user_jurisdiction ON user_free_usage(user_id, jurisdiction_id);
