-- V4__remove_subscriptions_refactor_entitlements.sql
-- Remove subscriptions table and refactor to use entitlements as primary access control

-- Drop subscriptions table and related indexes
DROP INDEX IF EXISTS idx_subscriptions_status;
DROP INDEX IF EXISTS idx_subscriptions_stripe;
DROP INDEX IF EXISTS idx_subscriptions_jurisdiction;
DROP INDEX IF EXISTS idx_subscriptions_user;
DROP TABLE IF EXISTS subscriptions;

-- Update entitlements table structure
ALTER TABLE entitlements
    DROP COLUMN IF EXISTS entitlement_type,
    DROP COLUMN IF EXISTS type,
    DROP COLUMN IF EXISTS provider,
    DROP COLUMN IF EXISTS provider_ref;

-- Add new columns for comprehensive entitlement management
ALTER TABLE entitlements
    ADD COLUMN IF NOT EXISTS purchase_type VARCHAR(20) NOT NULL DEFAULT 'subscription' CHECK (purchase_type IN ('subscription', 'lifetime')),
    ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS amount DECIMAL(10, 2),
    ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS billing_period VARCHAR(20) CHECK (billing_period IN ('monthly', 'yearly', 'lifetime')),
    ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ;

-- Add unique constraint for user-jurisdiction combination (one active entitlement per jurisdiction)
CREATE UNIQUE INDEX idx_entitlements_user_jurisdiction_active 
    ON entitlements(user_id, jurisdiction_id) 
    WHERE status = 'active' AND deleted_at IS NULL;

-- Add index for Stripe subscription lookups
CREATE INDEX idx_entitlements_stripe_subscription ON entitlements(stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

-- Add index for Stripe customer lookups
CREATE INDEX idx_entitlements_stripe_customer ON entitlements(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

-- Add index for purchase type
CREATE INDEX idx_entitlements_purchase_type ON entitlements(purchase_type);

-- Update status check constraint to include more states
ALTER TABLE entitlements DROP CONSTRAINT IF EXISTS entitlements_status_check;
ALTER TABLE entitlements ADD CONSTRAINT entitlements_status_check 
    CHECK (status IN ('active', 'expired', 'canceled', 'past_due', 'unpaid'));

-- Link payments to entitlements
ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS entitlement_id BIGINT REFERENCES entitlements(id),
    ADD COLUMN IF NOT EXISTS jurisdiction_id BIGINT REFERENCES jurisdictions(id);

-- Add index for payment-entitlement relationship
CREATE INDEX idx_payments_entitlement ON payments(entitlement_id);
CREATE INDEX idx_payments_jurisdiction ON payments(jurisdiction_id);

-- Add comments for clarity
COMMENT ON TABLE entitlements IS 'Primary access control table for per-jurisdiction user access. Handles both subscriptions and lifetime purchases.';
COMMENT ON COLUMN entitlements.purchase_type IS 'Type of purchase: subscription (recurring) or lifetime (one-time)';
COMMENT ON COLUMN entitlements.stripe_subscription_id IS 'Stripe subscription ID for recurring payments';
COMMENT ON COLUMN entitlements.billing_period IS 'Billing frequency: monthly, yearly, or lifetime';
COMMENT ON COLUMN entitlements.auto_renew IS 'Whether subscription auto-renews (false for canceled or lifetime)';
COMMENT ON COLUMN entitlements.expires_at IS 'Expiration date for subscriptions. NULL for active lifetime purchases.';
