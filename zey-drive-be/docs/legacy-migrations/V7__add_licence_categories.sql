-- V7__add_licence_categories.sql
-- Add licence categories and licence category question mapping

-- ============================================
-- LICENCE CATEGORY TABLES
-- ============================================

CREATE TABLE licence_categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id),
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    local_icon_url VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_licence_code UNIQUE (jurisdiction_id, code)
);

CREATE INDEX idx_licence_categories_jurisdiction ON licence_categories(jurisdiction_id);
CREATE INDEX idx_licence_categories_code ON licence_categories(code);

-- Many-to-many mapping between licence categories and questions
CREATE TABLE licence_category_questions (
    id BIGSERIAL PRIMARY KEY,
    licence_category_id BIGINT NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_licence_category_question UNIQUE (licence_category_id, question_id)
);

CREATE INDEX idx_licence_category_questions_licence ON licence_category_questions(licence_category_id);
CREATE INDEX idx_licence_category_questions_question ON licence_category_questions(question_id);
