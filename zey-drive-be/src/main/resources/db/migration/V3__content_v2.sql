-- =====================================================================================
-- V3: content model v2 (BE-2)
--   * coverage override per book section
--   * content release media manifest
--   * topic-based licence scoping replaces the explicit question <-> licence join
--   * legacy JSONB asset columns replaced by media_assets (media_asset_id / media: keys)
--   * legacy mock-test system_config keys replaced by mock_test_configs
-- =====================================================================================

-- Coverage: admin override of the per-section target question count (NULL = computed)
ALTER TABLE book_sections ADD COLUMN target_questions INTEGER;
ALTER TABLE book_sections ADD CONSTRAINT chk_book_sections_target_questions
    CHECK (target_questions IS NULL OR target_questions >= 0);

-- Content releases: media list served by the manifest, and the minimum app version
ALTER TABLE content_releases ADD COLUMN media JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE content_releases ADD COLUMN min_app_version VARCHAR(20);

-- A question is available for a licence category through its topic (category_licence_categories),
-- so the legacy explicit assignment table goes.
DROP TABLE IF EXISTS licence_category_questions;

-- Legacy uploaded-asset JSONB (R2 metadata) on content rows: superseded by media_assets.
ALTER TABLE questions DROP COLUMN IF EXISTS assets;
ALTER TABLE options DROP COLUMN IF EXISTS assets;
ALTER TABLE explanations DROP COLUMN IF EXISTS assets;
ALTER TABLE traffic_signs DROP COLUMN IF EXISTS sign_asset;
ALTER TABLE traffic_signs DROP COLUMN IF EXISTS additional_assets;
ALTER TABLE traffic_signs DROP COLUMN IF EXISTS real_life_assets;
ALTER TABLE traffic_sign_categories DROP COLUMN IF EXISTS asset;

-- Legacy mock-test keys: mock_test_configs is the only source now.
DELETE FROM system_config WHERE name IN ('TOTAL_MOCK_QUESTIONS', 'PASSING_SCORE', 'MOCK_TEST_TIME_LIMIT_MINUTES');

-- Media stored by the local provider in dev; R2 in production. Both are valid.
ALTER TABLE media_assets ALTER COLUMN storage SET DEFAULT 'local';

-- Lookups used by the importer, the coverage report and the mock draw
CREATE INDEX IF NOT EXISTS idx_traffic_signs_section ON traffic_signs(book_section_id);
CREATE INDEX IF NOT EXISTS idx_questions_media ON questions(media_asset_id) WHERE media_asset_id IS NOT NULL;
