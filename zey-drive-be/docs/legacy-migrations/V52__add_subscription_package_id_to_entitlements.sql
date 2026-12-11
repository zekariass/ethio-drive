-- V52__add_subscription_package_id_to_entitlements.sql
-- Add subscription_package_id to entitlements for direct package reference.
-- Old provider-specific columns (stripe_subscription_id, etc.) are retained for historical data.

ALTER TABLE entitlements
    ADD COLUMN IF NOT EXISTS subscription_package_id BIGINT NULL REFERENCES subscription_packages(id);

-- Backfill from local_price_code where possible
UPDATE entitlements e
SET subscription_package_id = sp.id
FROM subscription_packages sp
WHERE e.local_price_code = sp.code
  AND e.subscription_package_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_entitlements_subscription_package
    ON entitlements(subscription_package_id)
    WHERE subscription_package_id IS NOT NULL;

COMMENT ON COLUMN entitlements.subscription_package_id IS 'FK to subscription_packages. Set for new entitlements created via the refactored payment system.';
