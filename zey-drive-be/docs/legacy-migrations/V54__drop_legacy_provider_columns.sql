-- =====================================================================
-- V54: Drop legacy Stripe/Google/Apple/RevenueCat columns and tables
-- Removes all provider-specific columns no longer used by the new
-- provider-neutral billing system.
-- =====================================================================

-- 1. Drop revenuecat_events table (no longer used)
DROP TABLE IF EXISTS revenuecat_events CASCADE;

-- 2. Drop legacy columns from entitlements
ALTER TABLE entitlements DROP COLUMN IF EXISTS stripe_subscription_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS stripe_customer_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS external_subscription_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS apple_original_transaction_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_app_user_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_entitlement_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_product_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_store;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_original_transaction_id;
ALTER TABLE entitlements DROP COLUMN IF EXISTS revenuecat_latest_event_id;

-- Drop legacy index on entitlements (external_subscription_id)
DROP INDEX IF EXISTS idx_entitlements_external_sub;

-- 3. Drop legacy columns from payments
ALTER TABLE payments DROP COLUMN IF EXISTS provider;
ALTER TABLE payments DROP COLUMN IF EXISTS provider_ref;
ALTER TABLE payments DROP COLUMN IF EXISTS type;
ALTER TABLE payments DROP COLUMN IF EXISTS stripe_session_id;
ALTER TABLE payments DROP COLUMN IF EXISTS stripe_payment_intent_id;
ALTER TABLE payments DROP COLUMN IF EXISTS external_transaction_id;
ALTER TABLE payments DROP COLUMN IF EXISTS product_id;
ALTER TABLE payments DROP COLUMN IF EXISTS amount;
ALTER TABLE payments DROP COLUMN IF EXISTS payment_method;
ALTER TABLE payments DROP COLUMN IF EXISTS receipt_url;
ALTER TABLE payments DROP COLUMN IF EXISTS starts_at;
ALTER TABLE payments DROP COLUMN IF EXISTS expires_at;

-- Drop legacy indexes on payments
DROP INDEX IF EXISTS idx_payments_external_txn;
DROP INDEX IF EXISTS idx_payments_stripe_session_id;

-- 4. Drop legacy columns from webhook_events
ALTER TABLE webhook_events DROP COLUMN IF EXISTS provider;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS stripe_event_id;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS payload;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS processed;

-- Drop legacy indexes on webhook_events
DROP INDEX IF EXISTS idx_webhook_events_provider;

-- 5. Drop legacy columns from subscription_packages
ALTER TABLE subscription_packages DROP COLUMN IF EXISTS stripe_price_id;
ALTER TABLE subscription_packages DROP COLUMN IF EXISTS stripe_coupon_id;
ALTER TABLE subscription_packages DROP COLUMN IF EXISTS google_product_id;
ALTER TABLE subscription_packages DROP COLUMN IF EXISTS apple_product_id;
ALTER TABLE subscription_packages DROP COLUMN IF EXISTS revenuecat_package_id;

-- 6. Update existing entitlements: set provider to 'CHAPA' where it's a legacy value
UPDATE entitlements SET provider = 'CHAPA' WHERE provider NOT IN ('CHAPA', 'MANUAL_TRANSFER');
