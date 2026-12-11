-- V1__initial_schema.sql
-- Initial database schema for Theory Test Platform

-- ============================================
-- COMPLIANCE TABLES
-- ============================================

CREATE TABLE countries (
    id BIGSERIAL PRIMARY KEY,
    country_code VARCHAR(10) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_countries_code ON countries(country_code);
CREATE INDEX idx_countries_active ON countries(active);

CREATE TABLE jurisdictions (
    id BIGSERIAL PRIMARY KEY,
    country_id BIGINT NOT NULL REFERENCES countries(id),
    region_code VARCHAR(10),
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_country_region UNIQUE (country_id, region_code)
);

CREATE INDEX idx_jurisdictions_code ON jurisdictions(code);
CREATE INDEX idx_jurisdictions_country_region ON jurisdictions(country_id, region_code);
CREATE INDEX idx_jurisdictions_active ON jurisdictions(active);
CREATE INDEX idx_jurisdictions_deleted_at ON jurisdictions(deleted_at);

CREATE TABLE system_config (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    name VARCHAR(100) NOT NULL,
    value TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_system_config_jurisdiction_name UNIQUE (jurisdiction_id, name)
);

CREATE INDEX idx_system_config_jurisdiction ON system_config(jurisdiction_id);

-- ============================================
-- USER & IDENTITY TABLES
-- ============================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(255),
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_deleted_at ON users(deleted_at);
CREATE INDEX idx_users_role ON users(role);

CREATE TABLE user_jurisdictions (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_jurisdiction UNIQUE (user_id, jurisdiction_id)
);

CREATE INDEX idx_user_jurisdictions_user_active ON user_jurisdictions(user_id, is_active);
CREATE INDEX idx_user_jurisdictions_jurisdiction ON user_jurisdictions(jurisdiction_id);

CREATE TABLE user_settings (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    setting_name VARCHAR(100) NOT NULL,
    setting_value VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_setting_name UNIQUE (user_id, setting_name)
);

CREATE INDEX idx_user_settings_user ON user_settings(user_id);

CREATE TABLE email_verification_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_email_verification_user ON email_verification_tokens(user_id);
CREATE INDEX idx_email_verification_token ON email_verification_tokens(token);
CREATE INDEX idx_email_verification_expires ON email_verification_tokens(expires_at);

CREATE TABLE password_reset_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);
CREATE INDEX idx_password_reset_token ON password_reset_tokens(token);
CREATE INDEX idx_password_reset_expires ON password_reset_tokens(expires_at);

-- ============================================
-- CONTENT TABLES
-- ============================================

CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_name UNIQUE (jurisdiction_id, name)
);

CREATE INDEX idx_categories_jurisdiction ON categories(jurisdiction_id);
CREATE INDEX idx_categories_active ON categories(active);
CREATE INDEX idx_categories_deleted_at ON categories(deleted_at);

CREATE TABLE questions (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES categories(id),
    question TEXT NOT NULL,
    explanation TEXT,
    translations JSONB,
    assets JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_questions_category ON questions(category_id);
CREATE INDEX idx_questions_active ON questions(active);
CREATE INDEX idx_questions_deleted_at ON questions(deleted_at);

CREATE TABLE options (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id),
    text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    position INTEGER NOT NULL,
    translations JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_question_position UNIQUE (question_id, position)
);

CREATE INDEX idx_options_question ON options(question_id);

CREATE TABLE tips (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id),
    content TEXT NOT NULL,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tips_question ON tips(question_id);
CREATE INDEX idx_tips_active ON tips(active);

-- ============================================
-- LEARNING TABLES
-- ============================================

CREATE TABLE revision_rounds (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    user_id UUID NOT NULL REFERENCES users(id),
    questions_count INTEGER NOT NULL,
    correctly_answered INTEGER NOT NULL DEFAULT 0,
    is_complete BOOLEAN NOT NULL DEFAULT FALSE,
    attempts_archived BOOLEAN NOT NULL DEFAULT FALSE,
    opened_at TIMESTAMPTZ NOT NULL,
    closed_at TIMESTAMPTZ,
    CONSTRAINT uk_user_jurisdiction_open UNIQUE (user_id, jurisdiction_id)
);

CREATE INDEX idx_revision_rounds_user_jurisdiction_closed ON revision_rounds(user_id, jurisdiction_id, closed_at);
CREATE INDEX idx_revision_rounds_jurisdiction ON revision_rounds(jurisdiction_id);
CREATE INDEX idx_revision_rounds_closed_at ON revision_rounds(closed_at);

CREATE TABLE revision_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    category_id BIGINT NOT NULL REFERENCES categories(id),
    round_id BIGINT NOT NULL REFERENCES revision_rounds(id),
    questions_count INTEGER NOT NULL,
    last_question_attempted_id BIGINT REFERENCES questions(id),
    is_complete BOOLEAN NOT NULL DEFAULT FALSE,
    reset_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_revision_sessions_user ON revision_sessions(user_id);
CREATE INDEX idx_revision_sessions_round ON revision_sessions(round_id);
CREATE INDEX idx_revision_sessions_user_category_round_complete ON revision_sessions(user_id, category_id, round_id, is_complete);

CREATE TABLE revision_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    session_id UUID NOT NULL REFERENCES revision_sessions(id),
    round_id BIGINT NOT NULL REFERENCES revision_rounds(id),
    question_id BIGINT NOT NULL REFERENCES questions(id),
    selected_option_id BIGINT NOT NULL REFERENCES options(id),
    is_correct BOOLEAN NOT NULL,
    attempt_count INTEGER NOT NULL,
    time_taken_seconds INTEGER NOT NULL,
    points_awarded INTEGER NOT NULL,
    viewed_explanation BOOLEAN NOT NULL DEFAULT FALSE,
    viewed_tip BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_question_session UNIQUE (user_id, question_id, session_id)
);

CREATE INDEX idx_revision_attempts_session ON revision_attempts(session_id);
CREATE INDEX idx_revision_attempts_user_question ON revision_attempts(user_id, question_id);

-- ============================================
-- ASSESSMENT TABLES
-- ============================================

CREATE TABLE mock_tests (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    status VARCHAR(20) NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'abandoned')),
    total_questions INTEGER NOT NULL,
    questions_answered INTEGER NOT NULL DEFAULT 0,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    score_percentage DOUBLE PRECISION,
    passed BOOLEAN NOT NULL DEFAULT FALSE,
    allocated_time_seconds INTEGER NOT NULL,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    abandoned_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mock_tests_user ON mock_tests(user_id);
CREATE INDEX idx_mock_tests_jurisdiction ON mock_tests(jurisdiction_id);
CREATE INDEX idx_mock_tests_status ON mock_tests(status);

CREATE TABLE mock_test_items (
    id BIGSERIAL PRIMARY KEY,
    mock_test_id BIGINT NOT NULL REFERENCES mock_tests(id),
    question_id BIGINT NOT NULL REFERENCES questions(id),
    question_order INTEGER NOT NULL,
    selected_option_id BIGINT REFERENCES options(id),
    is_correct BOOLEAN,
    time_taken_seconds INTEGER,
    answered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_test_question_order UNIQUE (mock_test_id, question_order)
);

CREATE INDEX idx_mock_test_items_test ON mock_test_items(mock_test_id);
CREATE INDEX idx_mock_test_items_question ON mock_test_items(question_id);

-- ============================================
-- GAMIFICATION TABLES
-- ============================================

CREATE TABLE leaderboard_entries (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    period_type VARCHAR(20) NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly', 'all_time')),
    total_points INTEGER NOT NULL DEFAULT 0,
    questions_answered INTEGER NOT NULL DEFAULT 0,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    avg_time_seconds DOUBLE PRECISION,
    help_used_count INTEGER NOT NULL DEFAULT 0,
    rank INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_jurisdiction_period UNIQUE (user_id, jurisdiction_id, period_type)
);

CREATE INDEX idx_leaderboard_user ON leaderboard_entries(user_id);
CREATE INDEX idx_leaderboard_jurisdiction_period ON leaderboard_entries(jurisdiction_id, period_type);
CREATE INDEX idx_leaderboard_points ON leaderboard_entries(total_points DESC);

-- ============================================
-- PAYMENT TABLES
-- ============================================

CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    stripe_session_id VARCHAR(255) UNIQUE,
    stripe_payment_intent_id VARCHAR(255),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
    payment_method VARCHAR(50),
    paid_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_user ON payments(user_id);
CREATE INDEX idx_payments_stripe_session ON payments(stripe_session_id);
CREATE INDEX idx_payments_status ON payments(status);

CREATE TABLE entitlements (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    entitlement_type VARCHAR(20) NOT NULL,
    type VARCHAR(20),
    provider VARCHAR(50),
    provider_ref VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
    starts_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_entitlements_user ON entitlements(user_id);
CREATE INDEX idx_entitlements_jurisdiction ON entitlements(jurisdiction_id);
CREATE INDEX idx_entitlements_status ON entitlements(status);
CREATE INDEX idx_entitlements_expires_at ON entitlements(expires_at);

CREATE TABLE subscriptions (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    stripe_subscription_id VARCHAR(255) UNIQUE,
    stripe_customer_id VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'unpaid')),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    billing_period VARCHAR(20) NOT NULL CHECK (billing_period IN ('monthly', 'yearly')),
    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,
    canceled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_jurisdiction ON subscriptions(jurisdiction_id);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);

CREATE TABLE webhook_events (
    id BIGSERIAL PRIMARY KEY,
    stripe_event_id VARCHAR(255) NOT NULL UNIQUE,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_stripe_event ON webhook_events(stripe_event_id);
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed);

-- ============================================
-- SYSTEM TABLES
-- ============================================

-- system_config table is defined earlier in the COMPLIANCE section

-- ============================================
-- INSERT DEFAULT SYSTEM CONFIG
-- ============================================

-- System config is now jurisdiction-specific and should be seeded in V2__seed_sample_data.sql
-- with proper jurisdiction_id values
