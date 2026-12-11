-- =====================================================================================
-- V1__baseline.sql : Zey Drive clean baseline (Ethiopia)
--
-- Replaces legacy migrations V1..V58 (kept for reference in docs/legacy-migrations/).
-- Rules (CONTRACT.md §3):
--   * All user-facing text lives in <entity>_translations tables (Amharic included).
--     Base tables keep only language-neutral data.
--   * No Stripe / RevenueCat / Apple / Google billing remains, no with_translation.
--   * Currency ETB, amounts in santim (amount_minor).
-- Until the first production deployment this file may be edited in place.
-- =====================================================================================

-- =====================================================================================
-- 1. COMPLIANCE / LOCALISATION
-- =====================================================================================

CREATE TABLE countries (
    id                 BIGSERIAL PRIMARY KEY,
    country_code       VARCHAR(10)  NOT NULL UNIQUE,
    name               VARCHAR(255) NOT NULL,
    flag_url           VARCHAR(255),
    main_language_code VARCHAR(10),
    active             BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_countries_active ON countries(active);

CREATE TABLE jurisdictions (
    id          BIGSERIAL PRIMARY KEY,
    country_id  BIGINT       NOT NULL REFERENCES countries(id),
    region_code VARCHAR(10),
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(255) NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_country_region UNIQUE (country_id, region_code)
);
CREATE INDEX idx_jurisdictions_country_region ON jurisdictions(country_id, region_code);
CREATE INDEX idx_jurisdictions_active ON jurisdictions(active);

-- Languages: am is the source language. Names are shown in their own script, never as flags.
CREATE TABLE languages (
    id                 BIGSERIAL PRIMARY KEY,
    code               VARCHAR(10)  NOT NULL UNIQUE,          -- BCP-47 (am, om, ti, en)
    name               VARCHAR(255) NOT NULL,                 -- English name (Amharic)
    native_name        VARCHAR(255) NOT NULL,                 -- own script (አማርኛ)
    is_source          BOOLEAN      NOT NULL DEFAULT FALSE,   -- exactly one: am
    is_ui_enabled      BOOLEAN      NOT NULL DEFAULT FALSE,   -- offered in the app language menu
    is_content_enabled BOOLEAN      NOT NULL DEFAULT FALSE,   -- content packs are built / served
    sort_order         INTEGER      NOT NULL DEFAULT 0,
    deleted_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX ux_languages_single_source ON languages(is_source) WHERE is_source = TRUE;

CREATE TABLE jurisdiction_languages (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    language_id     BIGINT      NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
    is_primary      BOOLEAN     NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    is_public       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ,
    CONSTRAINT uk_jurisdiction_language UNIQUE (jurisdiction_id, language_id)
);
CREATE INDEX idx_jurisdiction_languages_language ON jurisdiction_languages(language_id);

CREATE TABLE system_config (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT       NOT NULL REFERENCES jurisdictions(id),
    name            VARCHAR(100) NOT NULL,
    value           TEXT         NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_system_config_jurisdiction_name UNIQUE (jurisdiction_id, name)
);

-- =====================================================================================
-- 2. USERS & AUTH (email, Google, Apple, phone OTP, guest)
-- =====================================================================================

CREATE TABLE users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name      VARCHAR(255),
    email          VARCHAR(255),
    password       VARCHAR(255),
    auth_provider  VARCHAR(20)  NOT NULL DEFAULT 'email',
    provider_id    VARCHAR(255),
    phone_number   VARCHAR(15),
    is_guest       BOOLEAN      NOT NULL DEFAULT FALSE,
    role           VARCHAR(20)  NOT NULL DEFAULT 'student',
    email_verified BOOLEAN      NOT NULL DEFAULT FALSE,
    deleted_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT users_role_check CHECK (role IN ('student', 'admin')),
    CONSTRAINT users_auth_provider_check CHECK (auth_provider IN
        ('email', 'google', 'apple', 'email_google', 'email_apple', 'guest', 'phone'))
);
CREATE UNIQUE INDEX users_email_active_unique ON users (lower(email))
    WHERE deleted_at IS NULL AND email IS NOT NULL;
CREATE UNIQUE INDEX users_provider_id_active_unique ON users (provider_id)
    WHERE deleted_at IS NULL AND provider_id IS NOT NULL;
CREATE UNIQUE INDEX users_phone_number_active_unique ON users (phone_number)
    WHERE deleted_at IS NULL AND phone_number IS NOT NULL;
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_deleted_at ON users(deleted_at);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_auth_provider_provider_id ON users(auth_provider, provider_id);
CREATE INDEX idx_users_phone_number ON users(phone_number);
CREATE INDEX idx_users_is_guest ON users(is_guest) WHERE is_guest = TRUE;

CREATE TABLE user_jurisdictions (
    id              BIGSERIAL PRIMARY KEY,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id),
    is_active       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_jurisdiction UNIQUE (user_id, jurisdiction_id)
);
CREATE INDEX idx_user_jurisdictions_user_active ON user_jurisdictions(user_id, is_active);

CREATE TABLE user_languages (
    id              BIGSERIAL PRIMARY KEY,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    language_id     BIGINT      NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ,
    CONSTRAINT uk_user_jurisdiction_language UNIQUE (user_id, jurisdiction_id, language_id)
);
CREATE INDEX idx_user_languages_user_jurisdiction ON user_languages(user_id, jurisdiction_id);

CREATE TABLE user_settings (
    id            BIGSERIAL PRIMARY KEY,
    user_id       UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    setting_name  VARCHAR(100) NOT NULL,
    setting_value VARCHAR(500) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_setting_name UNIQUE (user_id, setting_name)
);

CREATE TABLE email_verification_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    used       BOOLEAN      NOT NULL DEFAULT FALSE,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_email_verification_user ON email_verification_tokens(user_id);
CREATE INDEX idx_email_verification_expires ON email_verification_tokens(expires_at);

CREATE TABLE password_reset_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    used       BOOLEAN      NOT NULL DEFAULT FALSE,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);
CREATE INDEX idx_password_reset_expires ON password_reset_tokens(expires_at);

CREATE TABLE refresh_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    revoked    BOOLEAN      NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

CREATE TABLE guest_sessions (
    id                 BIGSERIAL PRIMARY KEY,
    guest_user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at         TIMESTAMPTZ NOT NULL,
    revoked_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_guest_sessions_guest_user_id ON guest_sessions(guest_user_id);
CREATE INDEX idx_guest_sessions_expires_at ON guest_sessions(expires_at);

CREATE TABLE phone_otps (
    id            BIGSERIAL PRIMARY KEY,
    phone_number  VARCHAR(15) NOT NULL,
    otp_hash      VARCHAR(64) NOT NULL,
    expires_at    TIMESTAMPTZ NOT NULL,
    consumed_at   TIMESTAMPTZ,
    attempt_count INTEGER     NOT NULL DEFAULT 0,
    max_attempts  INTEGER     NOT NULL DEFAULT 5,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_phone_otps_phone_number ON phone_otps(phone_number);
CREATE INDEX idx_phone_otps_expires_at ON phone_otps(expires_at);

-- =====================================================================================
-- 3. MEDIA
-- =====================================================================================

CREATE TABLE media_assets (
    id         BIGSERIAL PRIMARY KEY,
    key        VARCHAR(500) NOT NULL UNIQUE,      -- e.g. signs/1.1.1/1.png
    mime       VARCHAR(100) NOT NULL,
    width      INTEGER,
    height     INTEGER,
    sha256     VARCHAR(64),
    size_bytes BIGINT,
    storage    VARCHAR(20)  NOT NULL DEFAULT 'r2', -- r2 | local
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_media_assets_storage CHECK (storage IN ('r2', 'local'))
);

-- =====================================================================================
-- 4. CONTENT: licence categories, topics, book, questions, traffic signs
--    Translation status: draft | machine | reviewed | published
--    source_hash: sha256 of the Amharic text a translation was made from (staleness check)
-- =====================================================================================

CREATE TABLE licence_categories (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id),
    code            VARCHAR(50) NOT NULL,
    sort_order      INTEGER     NOT NULL DEFAULT 0,
    is_default      BOOLEAN     NOT NULL DEFAULT FALSE,
    local_icon_url  VARCHAR(255),
    active          BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_licence_code UNIQUE (jurisdiction_id, code)
);
CREATE UNIQUE INDEX uk_jurisdiction_default_licence ON licence_categories(jurisdiction_id) WHERE is_default = TRUE;

CREATE TABLE licence_category_translations (
    id                  BIGSERIAL PRIMARY KEY,
    licence_category_id BIGINT       NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    language_id         BIGINT       NOT NULL REFERENCES languages(id),
    name                VARCHAR(255) NOT NULL,
    description         TEXT,
    status              VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash         VARCHAR(64),
    translated_by       UUID,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_licence_category_translation UNIQUE (licence_category_id, language_id),
    CONSTRAINT chk_licence_category_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_licence_category_translations_lang ON licence_category_translations(language_id, status);

-- Topics (two-level tree). A question is free when its topic or the topic's parent is free.
CREATE TABLE categories (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT       NOT NULL REFERENCES jurisdictions(id),
    code            VARCHAR(100) NOT NULL UNIQUE,
    parent_id       BIGINT REFERENCES categories(id) ON DELETE SET NULL,
    sort_order      INTEGER      NOT NULL DEFAULT 0,
    is_free         BOOLEAN      NOT NULL DEFAULT FALSE,
    icon            VARCHAR(100),                     -- lucide icon name
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_categories_jurisdiction ON categories(jurisdiction_id);
CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_active ON categories(active);

CREATE TABLE category_translations (
    id            BIGSERIAL PRIMARY KEY,
    category_id   BIGINT       NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    language_id   BIGINT       NOT NULL REFERENCES languages(id),
    name          VARCHAR(255) NOT NULL,
    description   TEXT,
    status        VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash   VARCHAR(64),
    translated_by UUID,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_category_translation UNIQUE (category_id, language_id),
    CONSTRAINT chk_category_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_category_translations_lang ON category_translations(language_id, status);

-- Empty = topic available for every licence category
CREATE TABLE category_licence_categories (
    category_id         BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    licence_category_id BIGINT NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (category_id, licence_category_id)
);
CREATE INDEX idx_category_licence_categories_lc ON category_licence_categories(licence_category_id);

-- Book (reading material): chapters = books, sections at any depth = book_sections
CREATE TABLE books (
    id         BIGSERIAL PRIMARY KEY,
    code       VARCHAR(50)  NOT NULL UNIQUE,  -- ch01
    number     VARCHAR(20)  NOT NULL UNIQUE,  -- "1"
    sort_order INTEGER      NOT NULL DEFAULT 0,
    is_free    BOOLEAN      NOT NULL DEFAULT FALSE,
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE book_translations (
    id            BIGSERIAL PRIMARY KEY,
    book_id       BIGINT       NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    language_id   BIGINT       NOT NULL REFERENCES languages(id),
    title         VARCHAR(500) NOT NULL,
    description   TEXT,
    status        VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash   VARCHAR(64),
    translated_by UUID,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_book_translation UNIQUE (book_id, language_id),
    CONSTRAINT chk_book_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_book_translations_lang ON book_translations(language_id, status);

CREATE TABLE book_licence_categories (
    book_id             BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    licence_category_id BIGINT NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (book_id, licence_category_id)
);

CREATE TABLE book_sections (
    id         BIGSERIAL PRIMARY KEY,
    book_id    BIGINT      NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    parent_id  BIGINT REFERENCES book_sections(id) ON DELETE CASCADE,
    number     VARCHAR(30) NOT NULL UNIQUE,      -- "1.1.1"
    sort_order INTEGER     NOT NULL DEFAULT 0,
    is_free    BOOLEAN,                          -- NULL = inherit from the book
    active     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_book_sections_book ON book_sections(book_id);
CREATE INDEX idx_book_sections_parent ON book_sections(parent_id);

CREATE TABLE book_section_translations (
    id              BIGSERIAL PRIMARY KEY,
    book_section_id BIGINT       NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    language_id     BIGINT       NOT NULL REFERENCES languages(id),
    title           VARCHAR(500) NOT NULL,
    body_md         TEXT,
    status          VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash     VARCHAR(64),
    translated_by   UUID,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_book_section_translation UNIQUE (book_section_id, language_id),
    CONSTRAINT chk_book_section_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_book_section_translations_lang ON book_section_translations(language_id, status);

CREATE TABLE book_section_licence_categories (
    book_section_id     BIGINT NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    licence_category_id BIGINT NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (book_section_id, licence_category_id)
);

-- Book sections a topic covers
CREATE TABLE category_sections (
    category_id     BIGINT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    book_section_id BIGINT NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    PRIMARY KEY (category_id, book_section_id)
);
CREATE INDEX idx_category_sections_section ON category_sections(book_section_id);

-- Questions v2
CREATE TABLE questions (
    id              BIGSERIAL PRIMARY KEY,
    code            VARCHAR(100) NOT NULL UNIQUE,            -- q-1.1.1-001
    category_id     BIGINT       NOT NULL REFERENCES categories(id),
    question_type   VARCHAR(20)  NOT NULL DEFAULT 'SINGLE_CHOICE',
    difficulty      INTEGER      NOT NULL DEFAULT 1,
    shuffle_options BOOLEAN      NOT NULL DEFAULT TRUE,
    status          VARCHAR(20)  NOT NULL DEFAULT 'draft',
    media_asset_id  BIGINT REFERENCES media_assets(id) ON DELETE SET NULL,
    source_ref      VARCHAR(255),                            -- e.g. book §1.1.1 p.12
    author_id       UUID,
    reviewer_id     UUID,
    assets          JSONB,                                   -- legacy uploaded asset metadata
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_questions_type CHECK (question_type IN ('SINGLE_CHOICE', 'TRUE_FALSE')),
    CONSTRAINT chk_questions_status CHECK (status IN ('draft', 'in_review', 'published')),
    CONSTRAINT chk_questions_difficulty CHECK (difficulty BETWEEN 1 AND 3)
);
CREATE INDEX idx_questions_category ON questions(category_id);
CREATE INDEX idx_questions_status_active ON questions(status, active) WHERE deleted_at IS NULL;

CREATE TABLE question_translations (
    id            BIGSERIAL PRIMARY KEY,
    question_id   BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    language_id   BIGINT      NOT NULL REFERENCES languages(id),
    question_text TEXT        NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'published',
    source_hash   VARCHAR(64),
    translated_by UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_question_translation UNIQUE (question_id, language_id),
    CONSTRAINT chk_question_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_question_translations_lang ON question_translations(language_id, status);

CREATE TABLE question_sections (
    question_id     BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    book_section_id BIGINT NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    PRIMARY KEY (question_id, book_section_id)
);
CREATE INDEX idx_question_sections_section ON question_sections(book_section_id);

-- Legacy explicit question-to-licence assignment (kept for the existing admin screens).
CREATE TABLE licence_category_questions (
    id                  BIGSERIAL PRIMARY KEY,
    licence_category_id BIGINT      NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    question_id         BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_licence_category_question UNIQUE (licence_category_id, question_id)
);
CREATE INDEX idx_licence_category_questions_question ON licence_category_questions(question_id);

-- Options: 2..question.max_options (default 4, cap 5); exactly one correct (enforced in the service)
CREATE TABLE options (
    id             BIGSERIAL PRIMARY KEY,
    question_id    BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    position       INTEGER     NOT NULL,
    is_correct     BOOLEAN     NOT NULL,
    media_asset_id BIGINT REFERENCES media_assets(id) ON DELETE SET NULL,
    assets         JSONB,
    deleted_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_question_position UNIQUE (question_id, position)
);
CREATE INDEX idx_options_question ON options(question_id);

CREATE TABLE option_translations (
    id            BIGSERIAL PRIMARY KEY,
    option_id     BIGINT      NOT NULL REFERENCES options(id) ON DELETE CASCADE,
    language_id   BIGINT      NOT NULL REFERENCES languages(id),
    text          TEXT        NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'published',
    source_hash   VARCHAR(64),
    translated_by UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_option_translation UNIQUE (option_id, language_id),
    CONSTRAINT chk_option_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_option_translations_lang ON option_translations(language_id, status);

CREATE TABLE explanations (
    id          BIGSERIAL PRIMARY KEY,
    question_id BIGINT      NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
    assets      JSONB,
    deleted_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE explanation_translations (
    id             BIGSERIAL PRIMARY KEY,
    explanation_id BIGINT      NOT NULL REFERENCES explanations(id) ON DELETE CASCADE,
    language_id    BIGINT      NOT NULL REFERENCES languages(id),
    body           TEXT        NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'published',
    source_hash    VARCHAR(64),
    translated_by  UUID,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_explanation_translation UNIQUE (explanation_id, language_id),
    CONSTRAINT chk_explanation_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_explanation_translations_lang ON explanation_translations(language_id, status);

CREATE TABLE tips (
    id            BIGSERIAL PRIMARY KEY,
    question_id   BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    assets        JSONB,
    display_order INTEGER,
    active        BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_tips_question ON tips(question_id);

CREATE TABLE tip_translations (
    id            BIGSERIAL PRIMARY KEY,
    tip_id        BIGINT      NOT NULL REFERENCES tips(id) ON DELETE CASCADE,
    language_id   BIGINT      NOT NULL REFERENCES languages(id),
    content       TEXT        NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'published',
    source_hash   VARCHAR(64),
    translated_by UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_tip_translation UNIQUE (tip_id, language_id),
    CONSTRAINT chk_tip_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_tip_translations_lang ON tip_translations(language_id, status);

-- Traffic signs
CREATE TABLE traffic_sign_categories (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT       NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    code            VARCHAR(100) NOT NULL UNIQUE,
    sort_order      INTEGER      NOT NULL DEFAULT 0,
    media_asset_id  BIGINT REFERENCES media_assets(id) ON DELETE SET NULL,
    asset           JSONB,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_traffic_sign_categories_jurisdiction ON traffic_sign_categories(jurisdiction_id);

CREATE TABLE traffic_sign_category_translations (
    id                       BIGSERIAL PRIMARY KEY,
    traffic_sign_category_id BIGINT       NOT NULL REFERENCES traffic_sign_categories(id) ON DELETE CASCADE,
    language_id              BIGINT       NOT NULL REFERENCES languages(id),
    name                     VARCHAR(255) NOT NULL,
    description              TEXT,
    status                   VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash              VARCHAR(64),
    translated_by            UUID,
    created_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_traffic_sign_category_translation UNIQUE (traffic_sign_category_id, language_id),
    CONSTRAINT chk_traffic_sign_category_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_traffic_sign_category_translations_lang ON traffic_sign_category_translations(language_id, status);

CREATE TABLE traffic_signs (
    id                BIGSERIAL PRIMARY KEY,
    category_id       BIGINT       NOT NULL REFERENCES traffic_sign_categories(id) ON DELETE CASCADE,
    code              VARCHAR(100) NOT NULL UNIQUE,
    sort_order        INTEGER      NOT NULL DEFAULT 0,
    media_asset_id    BIGINT REFERENCES media_assets(id) ON DELETE SET NULL,
    book_section_id   BIGINT REFERENCES book_sections(id) ON DELETE SET NULL,
    sign_asset        JSONB,
    additional_assets JSONB,
    real_life_assets  JSONB,
    is_active         BOOLEAN      NOT NULL DEFAULT TRUE,
    deleted_at        TIMESTAMPTZ,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_traffic_signs_category ON traffic_signs(category_id);

CREATE TABLE traffic_sign_translations (
    id              BIGSERIAL PRIMARY KEY,
    traffic_sign_id BIGINT       NOT NULL REFERENCES traffic_signs(id) ON DELETE CASCADE,
    language_id     BIGINT       NOT NULL REFERENCES languages(id),
    name            VARCHAR(500),
    description     TEXT,
    status          VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash     VARCHAR(64),
    translated_by   UUID,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_traffic_sign_translation UNIQUE (traffic_sign_id, language_id),
    CONSTRAINT chk_traffic_sign_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);
CREATE INDEX idx_traffic_sign_translations_lang ON traffic_sign_translations(language_id, status);

-- Content packs (one row per version and language)
CREATE TABLE content_releases (
    id           BIGSERIAL PRIMARY KEY,
    version      INTEGER      NOT NULL,
    lang         VARCHAR(10)  NOT NULL,
    published_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    published_by UUID,
    sha256       VARCHAR(64)  NOT NULL,
    size_bytes   BIGINT       NOT NULL,
    storage_key  VARCHAR(500) NOT NULL,
    notes        TEXT,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_content_releases_version_lang UNIQUE (version, lang)
);
CREATE INDEX idx_content_releases_lang_version ON content_releases(lang, version DESC);

-- =====================================================================================
-- 5. LEARNING (practice), FLAGS, READING
-- =====================================================================================

CREATE TABLE revision_sessions (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id                BIGINT      NOT NULL REFERENCES categories(id),
    licence_category_id        BIGINT REFERENCES licence_categories(id),
    last_question_attempted_id BIGINT REFERENCES questions(id) ON DELETE SET NULL,
    is_complete                BOOLEAN     NOT NULL DEFAULT FALSE,
    interrupted                BOOLEAN     NOT NULL DEFAULT FALSE,
    reset_at                   TIMESTAMPTZ,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_revision_sessions_user ON revision_sessions(user_id);
CREATE INDEX idx_revision_sessions_user_category_licence_complete
    ON revision_sessions(user_id, category_id, licence_category_id, is_complete);

CREATE TABLE revision_attempts (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id          UUID        NOT NULL REFERENCES revision_sessions(id) ON DELETE CASCADE,
    licence_category_id BIGINT REFERENCES licence_categories(id),
    question_id         BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_option_id  BIGINT      NOT NULL REFERENCES options(id) ON DELETE CASCADE,
    is_correct          BOOLEAN     NOT NULL,
    time_taken_seconds  INTEGER     NOT NULL,
    points_awarded      INTEGER     NOT NULL,
    viewed_explanation  BOOLEAN     NOT NULL DEFAULT FALSE,
    viewed_tip          BOOLEAN     NOT NULL DEFAULT FALSE,
    base_points         INTEGER     NOT NULL DEFAULT 0,
    bonus_points        INTEGER     NOT NULL DEFAULT 0,
    penalty_points      INTEGER     NOT NULL DEFAULT 0,
    client_event_id     UUID UNIQUE,                       -- offline sync idempotency
    device_id           BIGINT,                            -- FK added after devices
    occurred_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_question_session UNIQUE (user_id, question_id, session_id)
);
CREATE INDEX idx_revision_attempts_session ON revision_attempts(session_id);
CREATE INDEX idx_revision_attempts_user_question_licence ON revision_attempts(user_id, question_id, licence_category_id);

CREATE TABLE question_flags (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_question_flag UNIQUE (user_id, question_id)
);
CREATE INDEX idx_question_flags_question ON question_flags(question_id);

CREATE TABLE reading_progress (
    id              BIGSERIAL PRIMARY KEY,
    user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_section_id BIGINT       NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    progress        NUMERIC(5,4) NOT NULL DEFAULT 0,       -- 0..1
    completed       BOOLEAN      NOT NULL DEFAULT FALSE,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reading_progress_user_section UNIQUE (user_id, book_section_id),
    CONSTRAINT chk_reading_progress_range CHECK (progress >= 0 AND progress <= 1)
);

CREATE TABLE section_bookmarks (
    id              BIGSERIAL PRIMARY KEY,
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_section_id BIGINT      NOT NULL REFERENCES book_sections(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_section_bookmarks_user_section UNIQUE (user_id, book_section_id)
);

-- =====================================================================================
-- 6. MOCK TESTS
-- =====================================================================================

CREATE TABLE mock_test_configs (
    id                    BIGSERIAL PRIMARY KEY,
    jurisdiction_id       BIGINT      NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    licence_category_id   BIGINT      NOT NULL REFERENCES licence_categories(id) ON DELETE CASCADE,
    total_questions       INTEGER     NOT NULL DEFAULT 50,
    duration_minutes      INTEGER     NOT NULL DEFAULT 60,
    pass_mark             INTEGER     NOT NULL DEFAULT 37,
    topic_weights         JSONB       NOT NULL DEFAULT '{}'::jsonb,   -- {"<level-1 topic id>": weight}; {} = by bank size
    avoid_recent_sessions INTEGER     NOT NULL DEFAULT 2,
    active                BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_licence_category UNIQUE (jurisdiction_id, licence_category_id),
    CONSTRAINT chk_mock_test_configs_values CHECK (total_questions > 0 AND duration_minutes > 0
        AND pass_mark > 0 AND pass_mark <= total_questions AND avoid_recent_sessions >= 0)
);

-- =====================================================================================
-- 7. BILLING (ArifPay online, manual transfer + verify.et fallback)
-- =====================================================================================

CREATE TABLE subscription_packages (
    id                 BIGSERIAL PRIMARY KEY,
    jurisdiction_id    BIGINT        NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    code               VARCHAR(50)   NOT NULL,
    amount_minor       INTEGER       NOT NULL,              -- santim
    currency           VARCHAR(3)    NOT NULL DEFAULT 'ETB',
    period             VARCHAR(20)   NOT NULL,              -- 1_MONTH, 6_MONTH, 1_YEAR, LIFETIME
    duration_months    SMALLINT,
    is_active          BOOLEAN       NOT NULL DEFAULT TRUE,
    sale_type          VARCHAR(20)   NOT NULL DEFAULT 'NONE',
    sale_value         DECIMAL(10,2),
    sale_expire_at     TIMESTAMPTZ,
    sort_order         INTEGER       NOT NULL DEFAULT 0,
    badge              VARCHAR(50),
    available_from     TIMESTAMPTZ,
    available_until    TIMESTAMPTZ,
    max_devices        INTEGER,                             -- NULL = system_config device.default_max
    offline_lease_days INTEGER,                             -- NULL = lease.default_days / lease.lifetime_days
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subscription_packages_code UNIQUE (code),
    CONSTRAINT chk_subscription_packages_sale_type CHECK (sale_type IN ('NONE', 'FIXED', 'PERCENTAGE')),
    CONSTRAINT chk_subscription_package_period CHECK (
        (period = 'LIFETIME' AND duration_months IS NULL)
        OR (period <> 'LIFETIME' AND duration_months IS NOT NULL AND duration_months > 0))
);
CREATE INDEX idx_subscription_packages_jurisdiction ON subscription_packages(jurisdiction_id);
CREATE INDEX idx_subscription_packages_active ON subscription_packages(is_active);

CREATE TABLE subscription_package_translations (
    id                      BIGSERIAL PRIMARY KEY,
    subscription_package_id BIGINT       NOT NULL REFERENCES subscription_packages(id) ON DELETE CASCADE,
    language_id             BIGINT       NOT NULL REFERENCES languages(id),
    name                    VARCHAR(255) NOT NULL,
    description             TEXT,
    features_md             TEXT,
    status                  VARCHAR(20)  NOT NULL DEFAULT 'published',
    source_hash             VARCHAR(64),
    translated_by           UUID,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_subscription_package_translation UNIQUE (subscription_package_id, language_id),
    CONSTRAINT chk_subscription_package_translation_status CHECK (status IN ('draft', 'machine', 'reviewed', 'published'))
);

CREATE TABLE payment_methods (
    id                           BIGSERIAL PRIMARY KEY,
    jurisdiction_id              BIGINT       NOT NULL REFERENCES jurisdictions(id),
    code                         VARCHAR(50)  NOT NULL,
    display_name                 VARCHAR(100) NOT NULL,
    payment_channel              VARCHAR(30)  NOT NULL,
    provider_code                VARCHAR(50),
    display_order                INTEGER      NOT NULL DEFAULT 0,
    is_active                    BOOLEAN      NOT NULL DEFAULT TRUE,
    payment_instructions         TEXT,
    verification_params          JSONB,       -- safe, client-facing form metadata
    expected_settlement_context  JSONB,       -- private, server-only receiver data
    supports_online_verification BOOLEAN      NOT NULL DEFAULT FALSE,
    supports_manual_review       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_methods_jurisdiction_code UNIQUE (jurisdiction_id, code),
    CONSTRAINT chk_payment_methods_channel CHECK (payment_channel IN ('ONLINE_PAYMENT', 'MANUAL_TRANSFER'))
);
CREATE UNIQUE INDEX ux_one_active_online_payment_method ON payment_methods(payment_channel)
    WHERE payment_channel = 'ONLINE_PAYMENT' AND is_active = TRUE;
CREATE INDEX idx_payment_methods_channel_active ON payment_methods(payment_channel, is_active);

CREATE TABLE entitlements (
    id                      BIGSERIAL PRIMARY KEY,
    user_id                 UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id         BIGINT        NOT NULL REFERENCES jurisdictions(id),
    purchase_type           VARCHAR(20)   NOT NULL DEFAULT 'subscription',
    provider                VARCHAR(20)   NOT NULL DEFAULT 'ARIFPAY',
    amount                  DECIMAL(10,2),
    currency                VARCHAR(3)    DEFAULT 'ETB',
    billing_period          VARCHAR(20),
    local_price_code        VARCHAR(50),
    subscription_package_id BIGINT REFERENCES subscription_packages(id) ON DELETE SET NULL,
    current_period_start    TIMESTAMPTZ,
    current_period_end      TIMESTAMPTZ,
    status                  VARCHAR(20)   NOT NULL DEFAULT 'active',
    auto_renew              BOOLEAN       DEFAULT FALSE,
    starts_at               TIMESTAMPTZ   NOT NULL,
    expires_at              TIMESTAMPTZ,                      -- NULL for lifetime
    canceled_at             TIMESTAMPTZ,
    sale_type_applied       VARCHAR(20)   NOT NULL DEFAULT 'NONE',
    sale_amount             DECIMAL(10,2) NOT NULL DEFAULT 0,
    deleted_at              TIMESTAMPTZ,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_entitlements_purchase_type CHECK (purchase_type IN ('subscription', 'lifetime')),
    CONSTRAINT chk_entitlements_status CHECK (status IN ('active', 'expired', 'canceled', 'past_due', 'unpaid')),
    CONSTRAINT entitlements_billing_period_check CHECK (billing_period IS NULL
        OR billing_period ~ '^[0-9]+_(DAY|WEEK|MONTH|YEAR)$'
        OR billing_period IN ('monthly', 'yearly', 'lifetime', 'LIFETIME'))
);
CREATE INDEX idx_entitlements_user ON entitlements(user_id);
CREATE INDEX idx_entitlements_status ON entitlements(status);
CREATE INDEX idx_entitlements_expires_at ON entitlements(expires_at);
CREATE UNIQUE INDEX idx_entitlements_user_jurisdiction_active ON entitlements(user_id, jurisdiction_id)
    WHERE status = 'active' AND deleted_at IS NULL;

CREATE TABLE payments (
    id                               BIGSERIAL PRIMARY KEY,
    user_id                          UUID         NOT NULL REFERENCES users(id),
    entitlement_id                   BIGINT REFERENCES entitlements(id) ON DELETE SET NULL,
    jurisdiction_id                  BIGINT REFERENCES jurisdictions(id),
    subscription_package_id          BIGINT REFERENCES subscription_packages(id) ON DELETE SET NULL,
    payment_method_id                BIGINT REFERENCES payment_methods(id),
    payment_reference                VARCHAR(50)  NOT NULL UNIQUE,
    idempotency_key                  VARCHAR(100),
    payment_channel                  VARCHAR(30)  NOT NULL,
    amount_minor                     BIGINT       NOT NULL,
    currency                         VARCHAR(3)   NOT NULL DEFAULT 'ETB',
    status                           VARCHAR(30)  NOT NULL DEFAULT 'pending',
    verification_mode                VARCHAR(30),
    subscription_period_snapshot     VARCHAR(20)  NOT NULL,
    duration_months_snapshot         SMALLINT,
    payment_instruction_snapshot     JSONB,
    verification_context_snapshot    JSONB,
    verification_submission_snapshot JSONB,
    gateway_reference                VARCHAR(255),
    provider_transaction_id          VARCHAR(255),
    payment_expires_at               TIMESTAMPTZ,
    paid_at                          TIMESTAMPTZ,
    failed_at                        TIMESTAMPTZ,
    refunded_at                      TIMESTAMPTZ,
    reviewed_by                      UUID REFERENCES users(id),
    reviewed_at                      TIMESTAMPTZ,
    review_note                      TEXT,
    verification_failure_code        VARCHAR(80),
    verification_failure_details     JSONB,
    verification_completed_at        TIMESTAMPTZ,
    expired_at                       TIMESTAMPTZ,
    created_at                       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_payment_status CHECK (status IN ('initiated', 'pending', 'verification_pending',
        'review_required', 'succeeded', 'expired', 'failed', 'refunded')),
    CONSTRAINT chk_payment_channel CHECK (payment_channel IN ('ONLINE_PAYMENT', 'MANUAL_TRANSFER')),
    CONSTRAINT chk_payment_method_required_for_online CHECK (payment_method_id IS NOT NULL OR payment_channel = 'MANUAL_TRANSFER')
);
CREATE INDEX idx_payments_user_status ON payments(user_id, status);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_entitlement ON payments(entitlement_id);
CREATE INDEX idx_payments_subscription_package ON payments(subscription_package_id);
CREATE INDEX idx_payments_user_idempotency ON payments(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX idx_payments_provider_txn ON payments(provider_transaction_id) WHERE provider_transaction_id IS NOT NULL;
CREATE INDEX idx_payments_gateway_ref ON payments(gateway_reference) WHERE gateway_reference IS NOT NULL;
CREATE INDEX idx_payments_payment_method ON payments(payment_method_id) WHERE payment_method_id IS NOT NULL;
CREATE UNIQUE INDEX ux_payments_method_reference ON payments(payment_method_id, provider_transaction_id)
    WHERE provider_transaction_id IS NOT NULL AND payment_channel = 'MANUAL_TRANSFER' AND payment_method_id IS NOT NULL;

CREATE TABLE payment_verifications (
    id                          BIGSERIAL PRIMARY KEY,
    payment_id                  BIGINT       NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    provider_code               VARCHAR(50)  NOT NULL,
    bank_code                   VARCHAR(50)  NOT NULL,
    provider_idempotency_key    VARCHAR(160) NOT NULL,
    verify_request_id           UUID,
    client_submission_key       VARCHAR(160),
    request_payload             JSONB        NOT NULL,
    initial_response_payload    JSONB,
    latest_result_payload       JSONB,
    provider_processing_status  VARCHAR(30)  NOT NULL DEFAULT 'created',
    provider_status             VARCHAR(30),
    provider_verified           BOOLEAN,
    canonical_transaction_id    VARCHAR(255),
    verified_amount_minor       BIGINT,
    verified_currency           VARCHAR(3),
    provider_transaction_at     TIMESTAMPTZ,
    settlement_matched          BOOLEAN,
    settlement_ambiguous        BOOLEAN,
    settlement_match_confidence VARCHAR(30),
    settlement_match_reason     VARCHAR(100),
    terminal_outcome            VARCHAR(40),
    terminal_applied_at         TIMESTAMPTZ,
    error_code                  VARCHAR(80),
    error_message               TEXT,
    created_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    completed_at                TIMESTAMPTZ,
    CONSTRAINT chk_pv_processing_status CHECK (provider_processing_status IN
        ('created', 'submitted', 'queued', 'running', 'completed', 'failed', 'unknown'))
);
CREATE UNIQUE INDEX ux_payment_verifications_provider_idempotency ON payment_verifications(provider_idempotency_key);
CREATE UNIQUE INDEX ux_payment_verifications_verify_request_id ON payment_verifications(verify_request_id)
    WHERE verify_request_id IS NOT NULL;
CREATE UNIQUE INDEX ux_payment_verifications_payment_client_submission ON payment_verifications(payment_id, client_submission_key)
    WHERE client_submission_key IS NOT NULL;
CREATE UNIQUE INDEX ux_payment_verifications_one_active_attempt ON payment_verifications(payment_id)
    WHERE provider_processing_status IN ('created', 'submitted', 'queued', 'running');
CREATE INDEX idx_payment_verifications_payment ON payment_verifications(payment_id, created_at DESC);
CREATE INDEX idx_payment_verifications_active_poll ON payment_verifications(created_at)
    WHERE provider_processing_status IN ('submitted', 'queued', 'running', 'unknown');

CREATE TABLE webhook_events (
    id                 BIGSERIAL PRIMARY KEY,
    payment_id         BIGINT REFERENCES payments(id) ON DELETE SET NULL,
    payment_method_id  BIGINT REFERENCES payment_methods(id),
    source_type        VARCHAR(30)  NOT NULL,   -- ONLINE_PAYMENT_GATEWAY | TRANSFER_VERIFIER
    provider_code      VARCHAR(50)  NOT NULL,   -- ARIFPAY, CHAPA, VERIFY_ET ...
    provider_event_id  VARCHAR(255) NOT NULL,
    event_type         VARCHAR(100) NOT NULL,
    raw_payload        TEXT         NOT NULL,
    signature_verified BOOLEAN      NOT NULL DEFAULT FALSE,
    processing_status  VARCHAR(20)  NOT NULL DEFAULT 'received',
    processed_at       TIMESTAMPTZ,
    error_message      TEXT,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX ux_webhook_events_provider_event ON webhook_events(provider_code, provider_event_id);
CREATE INDEX idx_webhook_events_processing_status ON webhook_events(processing_status);
CREATE INDEX idx_webhook_events_payment ON webhook_events(payment_id) WHERE payment_id IS NOT NULL;

-- Free tier
CREATE TABLE free_usage_configs (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id),
    free_days       INTEGER     NOT NULL DEFAULT 0,
    free_questions  INTEGER     NOT NULL DEFAULT 0,
    free_mock_tests INTEGER     NOT NULL DEFAULT 1,
    updated_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_jurisdiction_free_config UNIQUE (jurisdiction_id)
);

CREATE TABLE user_free_usage (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id    BIGINT      NOT NULL REFERENCES jurisdictions(id),
    free_days          INTEGER     NOT NULL DEFAULT 0,
    days_used          INTEGER     NOT NULL DEFAULT 0,
    free_questions     INTEGER     NOT NULL DEFAULT 0,
    questions_answered INTEGER     NOT NULL DEFAULT 0,
    free_mock_tests    INTEGER     NOT NULL DEFAULT 1,
    mock_tests_taken   INTEGER     NOT NULL DEFAULT 0,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_jurisdiction_free_usage UNIQUE (user_id, jurisdiction_id)
);

-- =====================================================================================
-- 8. OFFLINE: devices, signed leases, sync events
-- =====================================================================================

CREATE TABLE devices (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_uuid UUID        NOT NULL,
    platform    VARCHAR(20),               -- android | ios | web
    model       VARCHAR(255),
    app_version VARCHAR(50),
    first_seen  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at  TIMESTAMPTZ,
    CONSTRAINT uq_devices_user_device UNIQUE (user_id, device_uuid)
);
CREATE INDEX idx_devices_user_active ON devices(user_id, last_seen DESC) WHERE revoked_at IS NULL;

ALTER TABLE revision_attempts
    ADD CONSTRAINT fk_revision_attempts_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL;

CREATE TABLE entitlement_leases (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_id   BIGINT      NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    premium     BOOLEAN     NOT NULL DEFAULT FALSE,
    key_id      VARCHAR(100),
    issued_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lease_until TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ
);
CREATE INDEX idx_entitlement_leases_user ON entitlement_leases(user_id, issued_at DESC);
CREATE INDEX idx_entitlement_leases_device ON entitlement_leases(device_id);

CREATE TABLE sync_events (
    id              BIGSERIAL PRIMARY KEY,
    client_event_id UUID         NOT NULL UNIQUE,
    user_id         UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_id       BIGINT REFERENCES devices(id) ON DELETE SET NULL,
    event_type      VARCHAR(40)  NOT NULL,
    payload         JSONB        NOT NULL,
    occurred_at     TIMESTAMPTZ  NOT NULL,
    received_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    status          VARCHAR(20)  NOT NULL DEFAULT 'accepted',
    reject_reason   VARCHAR(100),
    CONSTRAINT chk_sync_events_type CHECK (event_type IN
        ('PRACTICE_ATTEMPT', 'MOCK_TEST_COMPLETED', 'READING_PROGRESS', 'FLAG_SET', 'BOOKMARK_SET')),
    CONSTRAINT chk_sync_events_status CHECK (status IN ('accepted', 'rejected'))
);
CREATE INDEX idx_sync_events_user_received ON sync_events(user_id, received_at DESC);

-- mock tests (after devices so the FK can be inline)
CREATE TABLE mock_tests (
    id                     BIGSERIAL PRIMARY KEY,
    user_id                UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id        BIGINT      NOT NULL REFERENCES jurisdictions(id),
    licence_category_id    BIGINT      NOT NULL REFERENCES licence_categories(id),
    config_id              BIGINT REFERENCES mock_test_configs(id) ON DELETE SET NULL,
    status                 VARCHAR(20) NOT NULL DEFAULT 'not_started',
    total_questions        INTEGER     NOT NULL,
    questions_answered     INTEGER     NOT NULL DEFAULT 0,
    correct_answers        INTEGER     NOT NULL DEFAULT 0,
    total_score            INTEGER,
    passing_score          INTEGER     NOT NULL,
    passed                 BOOLEAN     NOT NULL DEFAULT FALSE,
    total_time_seconds     INTEGER,
    allocated_time_seconds INTEGER     NOT NULL,
    question_ids           JSONB,       -- drawn order: [questionId, ...]
    option_order           JSONB,       -- {"questionId": [optionId, ...]}
    client_event_id        UUID UNIQUE, -- offline MOCK_TEST_COMPLETED idempotency
    device_id              BIGINT REFERENCES devices(id) ON DELETE SET NULL,
    expires_at             TIMESTAMPTZ,
    started_at             TIMESTAMPTZ,
    completed_at           TIMESTAMPTZ,
    abandoned_at           TIMESTAMPTZ,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_mock_tests_status CHECK (status IN ('not_started', 'in_progress', 'completed', 'abandoned', 'expired'))
);
CREATE INDEX idx_mock_tests_user ON mock_tests(user_id, created_at DESC);
CREATE INDEX idx_mock_tests_licence_category ON mock_tests(licence_category_id);
CREATE INDEX idx_mock_tests_status ON mock_tests(status);

CREATE TABLE mock_test_items (
    id                 BIGSERIAL PRIMARY KEY,
    mock_test_id       BIGINT      NOT NULL REFERENCES mock_tests(id) ON DELETE CASCADE,
    question_id        BIGINT      NOT NULL REFERENCES questions(id),
    question_order     INTEGER     NOT NULL,
    selected_option_id BIGINT REFERENCES options(id) ON DELETE SET NULL,
    is_correct         BOOLEAN,
    time_taken_seconds INTEGER,
    answered_at        TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_test_question_order UNIQUE (mock_test_id, question_order)
);
CREATE INDEX idx_mock_test_items_question ON mock_test_items(question_id);

-- =====================================================================================
-- 9. GAMIFICATION
-- =====================================================================================

CREATE TABLE leaderboard_entries (
    id                 BIGSERIAL PRIMARY KEY,
    user_id            UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jurisdiction_id    BIGINT      NOT NULL REFERENCES jurisdictions(id),
    period_type        VARCHAR(20) NOT NULL,
    total_points       INTEGER     NOT NULL DEFAULT 0,
    questions_answered INTEGER     NOT NULL DEFAULT 0,
    correct_answers    INTEGER     NOT NULL DEFAULT 0,
    avg_time_seconds   DOUBLE PRECISION,
    help_used_count    INTEGER     NOT NULL DEFAULT 0,
    rank               INTEGER     NOT NULL DEFAULT 0,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_user_jurisdiction_period UNIQUE (user_id, jurisdiction_id, period_type),
    CONSTRAINT chk_leaderboard_period CHECK (period_type IN ('daily', 'weekly', 'monthly', 'all_time'))
);
CREATE INDEX idx_leaderboard_jurisdiction_period ON leaderboard_entries(jurisdiction_id, period_type);
CREATE INDEX idx_leaderboard_points ON leaderboard_entries(total_points DESC);

-- =====================================================================================
-- 10. SUPPORT
-- =====================================================================================

CREATE TABLE report_issues (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    question_id     BIGINT      NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id         UUID        NOT NULL,
    issue_type      VARCHAR(30) NOT NULL DEFAULT 'OTHER',
    description     TEXT        NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'NEW',
    admin_response  TEXT,
    resolved_by     UUID,
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_report_issue_status CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    CONSTRAINT chk_report_issue_type CHECK (issue_type IN
        ('INCORRECT_ANSWER', 'UNCLEAR_QUESTION', 'TRANSLATION_ERROR', 'TECHNICAL_ERROR', 'OTHER'))
);
CREATE INDEX idx_report_issues_question ON report_issues(question_id);
CREATE INDEX idx_report_issues_user ON report_issues(user_id);
CREATE INDEX idx_report_issues_status ON report_issues(status);

CREATE TABLE contact_threads (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID,
    guest_email VARCHAR(255),
    guest_name  VARCHAR(255),
    reference   VARCHAR(8)   NOT NULL UNIQUE,
    status      VARCHAR(20)  NOT NULL DEFAULT 'NEW',
    subject     VARCHAR(255) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_contact_thread_status CHECK (status IN ('NEW', 'READ', 'REPLIED', 'CLOSED')),
    CONSTRAINT chk_contact_threads_user_or_guest CHECK (
        (user_id IS NOT NULL AND guest_email IS NULL AND guest_name IS NULL)
        OR (user_id IS NULL AND guest_email IS NOT NULL AND guest_name IS NOT NULL))
);
CREATE INDEX idx_contact_threads_user ON contact_threads(user_id);
CREATE INDEX idx_contact_threads_guest_email ON contact_threads(guest_email);
CREATE INDEX idx_contact_threads_status ON contact_threads(status);

CREATE TABLE contact_messages (
    id          BIGSERIAL PRIMARY KEY,
    thread_id   BIGINT      NOT NULL REFERENCES contact_threads(id) ON DELETE CASCADE,
    sender_type VARCHAR(10) NOT NULL,
    sender_id   UUID,
    message     TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_contact_message_sender_type CHECK (sender_type IN ('USER', 'ADMIN', 'GUEST'))
);
CREATE INDEX idx_contact_messages_thread ON contact_messages(thread_id);
