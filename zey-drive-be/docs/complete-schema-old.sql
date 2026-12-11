-- ============================================
-- COMPLETE DATABASE SCHEMA
-- Theory Test Platform - All Tables
-- Generated for manual database setup
-- ============================================

-- ============================================
-- COMPLIANCE TABLES
-- ============================================

CREATE TABLE countries (
    id BIGSERIAL PRIMARY KEY,
    country_code VARCHAR(10) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    flag_url VARCHAR(500),
    main_language_code VARCHAR(10),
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

CREATE TABLE languages (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(10) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    short_display_name VARCHAR(255),
    flag_url VARCHAR(500),
    direction VARCHAR(3) NOT NULL,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_languages_code ON languages(code);
CREATE INDEX idx_languages_deleted_at ON languages(deleted_at);

COMMENT ON TABLE languages IS 'Languages available in the system';
COMMENT ON COLUMN languages.code IS 'ISO 639-1 two-letter language code';
COMMENT ON COLUMN languages.name IS 'Internal name of the language';
COMMENT ON COLUMN languages.display_name IS 'Full display name for the language (e.g., "English", "العربية")';
COMMENT ON COLUMN languages.short_display_name IS 'Short/abbreviated display name (e.g., "EN", "AR")';
COMMENT ON COLUMN languages.direction IS 'Text direction: "ltr" for left-to-right, "rtl" for right-to-left';
COMMENT ON COLUMN languages.deleted_at IS 'Soft delete timestamp';

CREATE TABLE jurisdiction_languages (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    language_id BIGINT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT uk_jurisdiction_language UNIQUE (jurisdiction_id, language_id)
);

CREATE INDEX idx_jurisdiction_languages_jurisdiction ON jurisdiction_languages(jurisdiction_id);
CREATE INDEX idx_jurisdiction_languages_language ON jurisdiction_languages(language_id);
CREATE INDEX idx_jurisdiction_languages_primary ON jurisdiction_languages(jurisdiction_id, is_primary) WHERE is_primary = TRUE;
CREATE INDEX idx_jurisdiction_languages_active ON jurisdiction_languages(is_active);

COMMENT ON TABLE jurisdiction_languages IS 'Languages available for each jurisdiction';
COMMENT ON COLUMN jurisdiction_languages.is_primary IS 'Indicates if this is the primary language for the jurisdiction (only one per jurisdiction)';
COMMENT ON COLUMN jurisdiction_languages.is_active IS 'Indicates if this language is currently active for the jurisdiction';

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
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_jurisdiction UNIQUE (user_id, jurisdiction_id)
);

CREATE INDEX idx_user_jurisdictions_user_active ON user_jurisdictions(user_id, is_active);
CREATE INDEX idx_user_jurisdictions_jurisdiction ON user_jurisdictions(jurisdiction_id);

CREATE TABLE user_languages (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    language_id BIGINT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    CONSTRAINT uk_user_jurisdiction_language UNIQUE (user_id, jurisdiction_id, language_id)
);

CREATE INDEX idx_user_languages_user ON user_languages(user_id);
CREATE INDEX idx_user_languages_jurisdiction ON user_languages(jurisdiction_id);
CREATE INDEX idx_user_languages_language ON user_languages(language_id);
CREATE INDEX idx_user_languages_user_jurisdiction ON user_languages(user_id, jurisdiction_id);

COMMENT ON TABLE user_languages IS 'Languages selected by users for each jurisdiction';
COMMENT ON COLUMN user_languages.user_id IS 'Reference to the user';
COMMENT ON COLUMN user_languages.jurisdiction_id IS 'Reference to the jurisdiction';
COMMENT ON COLUMN user_languages.language_id IS 'Reference to the language';

CREATE TABLE user_settings (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    setting_name VARCHAR(100) NOT NULL,
    setting_value VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_setting_name UNIQUE (user_id, setting_name)
);

CREATE INDEX idx_user_settings_user ON user_settings(user_id);

CREATE TABLE user_activities (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL,
    activity_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_activities_user ON user_activities(user_id);
CREATE INDEX idx_user_activities_type ON user_activities(activity_type);
CREATE INDEX idx_user_activities_created_at ON user_activities(created_at);

CREATE TABLE email_verification_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);
CREATE INDEX idx_password_reset_token ON password_reset_tokens(token);
CREATE INDEX idx_password_reset_expires ON password_reset_tokens(expires_at);

CREATE TABLE refresh_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- ============================================
-- CONTENT TABLES
-- ============================================

CREATE TABLE categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    parent_id BIGINT REFERENCES categories(id),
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
CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_active ON categories(active);
CREATE INDEX idx_categories_deleted_at ON categories(deleted_at);

CREATE TABLE licence_categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    code VARCHAR(10) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    translations JSONB,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_licence_code UNIQUE (jurisdiction_id, code)
);

CREATE INDEX idx_licence_categories_jurisdiction ON licence_categories(jurisdiction_id);
CREATE INDEX idx_licence_categories_code ON licence_categories(code);
CREATE INDEX idx_licence_categories_active ON licence_categories(active);
CREATE INDEX idx_licence_categories_deleted_at ON licence_categories(deleted_at);

CREATE TABLE questions (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES categories(id),
    question TEXT NOT NULL,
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

CREATE TABLE licence_category_questions (
    id BIGSERIAL PRIMARY KEY,
    licence_category_id BIGINT NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_licence_category_question UNIQUE (licence_category_id, question_id)
);

CREATE INDEX idx_licence_category_questions_licence ON licence_category_questions(licence_category_id);
CREATE INDEX idx_licence_category_questions_question ON licence_category_questions(question_id);

CREATE TABLE options (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    position INTEGER NOT NULL,
    asset VARCHAR(500),
    translations JSONB,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_question_position UNIQUE (question_id, position)
);

CREATE INDEX idx_options_question ON options(question_id);
CREATE INDEX idx_options_deleted_at ON options(deleted_at);

CREATE TABLE explanations (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    translations JSONB,
    assets JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_explanations_question ON explanations(question_id) WHERE question_id IS NOT NULL;

CREATE TABLE tips (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tips_question ON tips(question_id);
CREATE INDEX idx_tips_active ON tips(active);

CREATE TABLE question_reports (
    id BIGSERIAL PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id),
    user_id UUID NOT NULL REFERENCES users(id),
    report_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_question_reports_question ON question_reports(question_id);
CREATE INDEX idx_question_reports_user ON question_reports(user_id);
CREATE INDEX idx_question_reports_status ON question_reports(status);

CREATE TABLE traffic_sign_categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    asset VARCHAR(500),
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_traffic_sign_category_name UNIQUE (jurisdiction_id, name)
);

CREATE INDEX idx_traffic_sign_categories_jurisdiction ON traffic_sign_categories(jurisdiction_id);
CREATE INDEX idx_traffic_sign_categories_active ON traffic_sign_categories(active);
CREATE INDEX idx_traffic_sign_categories_deleted_at ON traffic_sign_categories(deleted_at);

CREATE TABLE traffic_signs (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES traffic_sign_categories(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    meaning TEXT,
    assets JSONB,
    translations JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_traffic_signs_category ON traffic_signs(category_id);
CREATE INDEX idx_traffic_signs_active ON traffic_signs(active);
CREATE INDEX idx_traffic_signs_deleted_at ON traffic_signs(deleted_at);

CREATE TABLE mock_test_configs (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    licence_category_id BIGINT REFERENCES licence_categories(id),
    total_questions INTEGER NOT NULL,
    pass_percentage DECIMAL(5, 2) NOT NULL,
    time_limit_minutes INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_licence_category UNIQUE (jurisdiction_id, licence_category_id)
);

CREATE INDEX idx_mock_test_configs_jurisdiction ON mock_test_configs(jurisdiction_id);
CREATE INDEX idx_mock_test_configs_licence_category ON mock_test_configs(licence_category_id);

-- ============================================
-- LEARNING TABLES
-- ============================================

CREATE TABLE revision_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES categories(id),
    licence_category_id BIGINT REFERENCES licence_categories(id),
    last_question_attempted_id BIGINT REFERENCES questions(id),
    is_complete BOOLEAN NOT NULL DEFAULT FALSE,
    interrupted BOOLEAN NOT NULL DEFAULT FALSE,
    reset_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_revision_sessions_user ON revision_sessions(user_id);
CREATE INDEX idx_revision_sessions_category ON revision_sessions(category_id);
CREATE INDEX idx_revision_sessions_licence_category ON revision_sessions(licence_category_id);
CREATE INDEX idx_revision_sessions_user_category_complete ON revision_sessions(user_id, category_id, is_complete);

CREATE TABLE revision_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    session_id UUID NOT NULL REFERENCES revision_sessions(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id),
    licence_category_id BIGINT REFERENCES licence_categories(id),
    selected_option_id BIGINT NOT NULL REFERENCES options(id),
    is_correct BOOLEAN NOT NULL,
    time_taken_seconds INTEGER NOT NULL,
    points_awarded INTEGER NOT NULL,
    viewed_explanation BOOLEAN NOT NULL DEFAULT FALSE,
    viewed_tip BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_question_session UNIQUE (user_id, question_id, session_id)
);

CREATE INDEX idx_revision_attempts_session ON revision_attempts(session_id);
CREATE INDEX idx_revision_attempts_user_question ON revision_attempts(user_id, question_id);
CREATE INDEX idx_revision_attempts_licence_category ON revision_attempts(licence_category_id);

CREATE TABLE question_flags (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_question_flag UNIQUE (user_id, question_id)
);

CREATE INDEX idx_question_flags_user ON question_flags(user_id);
CREATE INDEX idx_question_flags_question ON question_flags(question_id);

-- ============================================
-- ASSESSMENT TABLES
-- ============================================

CREATE TABLE mock_tests (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    licence_category_id BIGINT REFERENCES licence_categories(id),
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
CREATE INDEX idx_mock_tests_licence_category ON mock_tests(licence_category_id);
CREATE INDEX idx_mock_tests_status ON mock_tests(status);

CREATE TABLE mock_test_items (
    id BIGSERIAL PRIMARY KEY,
    mock_test_id BIGINT NOT NULL REFERENCES mock_tests(id) ON DELETE CASCADE,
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
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
-- PAYMENT & SUBSCRIPTION TABLES
-- ============================================

CREATE TABLE subscription_packages (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    billing_period VARCHAR(20) NOT NULL,
    stripe_price_id VARCHAR(255),
    features JSONB,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subscription_packages_code UNIQUE (code),
    CONSTRAINT uq_subscription_packages_jurisdiction_billing UNIQUE (jurisdiction_id, billing_period)
);

CREATE INDEX idx_subscription_packages_jurisdiction ON subscription_packages(jurisdiction_id);
CREATE INDEX idx_subscription_packages_active ON subscription_packages(active);
CREATE INDEX idx_subscription_packages_stripe_price ON subscription_packages(stripe_price_id);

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
    purchase_type VARCHAR(50) NOT NULL,
    billing_period VARCHAR(20),
    local_price_code VARCHAR(10),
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

CREATE TABLE free_usage_configs (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    daily_revision_limit INTEGER NOT NULL DEFAULT 10,
    daily_mock_test_limit INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_jurisdiction_free_config UNIQUE (jurisdiction_id)
);

CREATE INDEX idx_free_usage_configs_jurisdiction ON free_usage_configs(jurisdiction_id);

CREATE TABLE user_free_usage (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    usage_date DATE NOT NULL,
    revision_count INTEGER NOT NULL DEFAULT 0,
    mock_test_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_jurisdiction_free_usage UNIQUE (user_id, jurisdiction_id, usage_date)
);

CREATE INDEX idx_user_free_usage_user ON user_free_usage(user_id);
CREATE INDEX idx_user_free_usage_jurisdiction ON user_free_usage(jurisdiction_id);
CREATE INDEX idx_user_free_usage_date ON user_free_usage(usage_date);

-- ============================================
-- SUPPORT TABLES
-- ============================================

CREATE TABLE report_issues (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    issue_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    contact_email VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'resolved', 'closed')),
    admin_notes TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_report_issues_user ON report_issues(user_id);
CREATE INDEX idx_report_issues_jurisdiction ON report_issues(jurisdiction_id);
CREATE INDEX idx_report_issues_status ON report_issues(status);
CREATE INDEX idx_report_issues_created_at ON report_issues(created_at);

CREATE TABLE contact_threads (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    guest_email VARCHAR(255),
    subject VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    priority VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    assigned_to_admin_id UUID REFERENCES users(id),
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contact_threads_user ON contact_threads(user_id);
CREATE INDEX idx_contact_threads_guest_email ON contact_threads(guest_email);
CREATE INDEX idx_contact_threads_status ON contact_threads(status);
CREATE INDEX idx_contact_threads_assigned_to ON contact_threads(assigned_to_admin_id);
CREATE INDEX idx_contact_threads_created_at ON contact_threads(created_at);

CREATE TABLE contact_messages (
    id BIGSERIAL PRIMARY KEY,
    thread_id BIGINT NOT NULL REFERENCES contact_threads(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id),
    sender_type VARCHAR(20) NOT NULL CHECK (sender_type IN ('user', 'admin', 'guest')),
    message TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contact_messages_thread ON contact_messages(thread_id);
CREATE INDEX idx_contact_messages_sender ON contact_messages(sender_id);
CREATE INDEX idx_contact_messages_created_at ON contact_messages(created_at);

-- ============================================
-- TRIGGERS FOR AUTO-UPDATE TIMESTAMPS
-- ============================================

-- Languages trigger
CREATE OR REPLACE FUNCTION update_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_languages_updated_at
    BEFORE UPDATE ON languages
    FOR EACH ROW
    EXECUTE FUNCTION update_languages_updated_at();

-- Jurisdiction Languages trigger
CREATE OR REPLACE FUNCTION update_jurisdiction_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_jurisdiction_languages_updated_at
    BEFORE UPDATE ON jurisdiction_languages
    FOR EACH ROW
    EXECUTE FUNCTION update_jurisdiction_languages_updated_at();

-- User Languages trigger
CREATE OR REPLACE FUNCTION update_user_languages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_languages_updated_at
    BEFORE UPDATE ON user_languages
    FOR EACH ROW
    EXECUTE FUNCTION update_user_languages_updated_at();

-- ============================================
-- NOTES
-- ============================================
-- 1. This schema includes all tables from the application
-- 2. All timestamp columns use TIMESTAMPTZ for timezone awareness
-- 3. Soft deletes use deleted_at column where applicable
-- 4. Foreign key constraints include ON DELETE CASCADE where appropriate
-- 5. Indexes are created for commonly queried columns
-- 6. Unique constraints ensure data integrity
-- 7. Check constraints validate enum-like values
-- 8. Triggers automatically update updated_at timestamps on specific tables
-- 9. JSONB columns are used for flexible, translatable content
-- 10. UUID is used for user IDs for better security and distribution
