-- =====================================================================================
-- V4: billing + offline server (BE-3). CONTRACT §3, §6, §7, §8.
-- Every statement is idempotent (IF [NOT] EXISTS) so it tolerates columns another
-- stream may have added in V3.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Packages (§8): explicit sale price + optional licence-category scope.
-- sort_order, badge, available_from/until, max_devices and offline_lease_days are in V1.
-- -------------------------------------------------------------------------------------
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS sort_order         INTEGER NOT NULL DEFAULT 0;
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS badge              VARCHAR(50);
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS available_from     TIMESTAMPTZ;
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS available_until    TIMESTAMPTZ;
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS max_devices        INTEGER;
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS offline_lease_days INTEGER;
-- Sale price in santim; applies while sale_expire_at is NULL or in the future.
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS sale_price_minor   INTEGER;
-- NULL or [] = every licence category; otherwise licence category codes, e.g. ["MOTO"].
ALTER TABLE subscription_packages ADD COLUMN IF NOT EXISTS licence_category_scope JSONB;

ALTER TABLE subscription_packages DROP CONSTRAINT IF EXISTS chk_subscription_packages_sale_price;
ALTER TABLE subscription_packages ADD CONSTRAINT chk_subscription_packages_sale_price
    CHECK (sale_price_minor IS NULL OR sale_price_minor >= 0);
ALTER TABLE subscription_packages DROP CONSTRAINT IF EXISTS chk_subscription_packages_devices;
ALTER TABLE subscription_packages ADD CONSTRAINT chk_subscription_packages_devices
    CHECK ((max_devices IS NULL OR max_devices > 0) AND (offline_lease_days IS NULL OR offline_lease_days > 0));

-- Several packages may share a period (promos): drop any UNIQUE (jurisdiction_id, period).
DO $$
DECLARE c RECORD;
BEGIN
    FOR c IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'subscription_packages' AND con.contype = 'u'
          AND (SELECT array_agg(att.attname::text ORDER BY att.attname)
               FROM unnest(con.conkey) k JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = k)
              = ARRAY['jurisdiction_id', 'period']
    LOOP
        EXECUTE format('ALTER TABLE subscription_packages DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

-- -------------------------------------------------------------------------------------
-- Payments: which checkout flavour was used, and when the gateway was last polled.
-- -------------------------------------------------------------------------------------
ALTER TABLE payments ADD COLUMN IF NOT EXISTS checkout_method       VARCHAR(30);   -- ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR | CHAPA
ALTER TABLE payments ADD COLUMN IF NOT EXISTS last_gateway_check_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_payments_open_online ON payments(created_at)
    WHERE payment_channel = 'ONLINE_PAYMENT' AND status IN ('initiated', 'pending');
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at) WHERE status = 'succeeded';

-- -------------------------------------------------------------------------------------
-- Devices and leases (§6)
-- -------------------------------------------------------------------------------------
ALTER TABLE devices ADD COLUMN IF NOT EXISTS revoked_reason VARCHAR(50);   -- DEVICE_LIMIT | ADMIN | RECLAIMED
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON devices(last_seen);
ALTER TABLE entitlement_leases ADD COLUMN IF NOT EXISTS jti UUID;
ALTER TABLE entitlement_leases ADD COLUMN IF NOT EXISTS package_code VARCHAR(50);

-- -------------------------------------------------------------------------------------
-- Sync (§7): last-write-wins needs the client time of the last write; pull needs a
-- server-side updated_at and tombstones for un-flag / un-bookmark.
-- -------------------------------------------------------------------------------------
ALTER TABLE question_flags    ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE question_flags    ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ;
ALTER TABLE section_bookmarks ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE section_bookmarks ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ;
ALTER TABLE reading_progress  ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ;
ALTER TABLE revision_attempts ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;
ALTER TABLE mock_tests        ADD COLUMN IF NOT EXISTS client_session_id VARCHAR(100);
ALTER TABLE mock_tests        ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_question_flags_user_updated    ON question_flags(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_section_bookmarks_user_updated ON section_bookmarks(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_reading_progress_user_updated  ON reading_progress(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_mock_tests_user_updated        ON mock_tests(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_sync_events_user_type          ON sync_events(user_id, event_type);

CREATE TABLE IF NOT EXISTS sync_tombstones (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity      VARCHAR(20) NOT NULL,            -- FLAG | BOOKMARK
    entity_id   BIGINT      NOT NULL,            -- question id | book section id
    occurred_at TIMESTAMPTZ NOT NULL,            -- client time of the delete (LWW)
    deleted_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sync_tombstones UNIQUE (user_id, entity, entity_id),
    CONSTRAINT chk_sync_tombstones_entity CHECK (entity IN ('FLAG', 'BOOKMARK'))
);
CREATE INDEX IF NOT EXISTS idx_sync_tombstones_user_deleted ON sync_tombstones(user_id, deleted_at);
