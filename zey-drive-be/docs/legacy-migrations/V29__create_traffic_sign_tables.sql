-- Create traffic_sign_categories table
CREATE TABLE traffic_sign_categories (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    translations JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_jurisdiction_traffic_sign_category_name UNIQUE (jurisdiction_id, name)
);

-- Create indexes for traffic_sign_categories
CREATE INDEX idx_traffic_sign_categories_jurisdiction ON traffic_sign_categories(jurisdiction_id);
CREATE INDEX idx_traffic_sign_categories_active ON traffic_sign_categories(is_active);
CREATE INDEX idx_traffic_sign_categories_deleted_at ON traffic_sign_categories(deleted_at);

-- Create traffic_signs table
CREATE TABLE traffic_signs (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES traffic_sign_categories(id) ON DELETE CASCADE,
    description TEXT,
    translations JSONB,
    sign_asset JSONB,
    additional_assets JSONB,
    real_life_assets JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for traffic_signs
CREATE INDEX idx_traffic_signs_category ON traffic_signs(category_id);
CREATE INDEX idx_traffic_signs_active ON traffic_signs(is_active);
CREATE INDEX idx_traffic_signs_deleted_at ON traffic_signs(deleted_at);

-- Add comments
COMMENT ON TABLE traffic_sign_categories IS 'Traffic sign categories organized by jurisdiction';
COMMENT ON TABLE traffic_signs IS 'Traffic signs with descriptions, assets, and translations';
COMMENT ON COLUMN traffic_sign_categories.translations IS 'JSON object containing translations for name and description';
COMMENT ON COLUMN traffic_signs.translations IS 'JSON object containing translations for description';
COMMENT ON COLUMN traffic_signs.sign_asset IS 'Main sign image/asset';
COMMENT ON COLUMN traffic_signs.additional_assets IS 'Additional related assets';
COMMENT ON COLUMN traffic_signs.real_life_assets IS 'Real-life example photos';
