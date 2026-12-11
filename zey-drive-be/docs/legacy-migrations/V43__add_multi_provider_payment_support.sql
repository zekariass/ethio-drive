---- =====================================================================
---- V43: Multi-Provider Payment Support
---- Adds provider tracking and external subscription identifiers
---- for Google Play Billing and Apple In-App Purchase support.
---- Backward compatible: existing Stripe data defaults to 'STRIPE'.
---- =====================================================================
--
---- 1. ENTITLEMENTS: Add provider and external subscription tracking
--ALTER TABLE entitlements ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'STRIPE';
--ALTER TABLE entitlements ADD COLUMN external_subscription_id VARCHAR(255);
--ALTER TABLE entitlements ADD COLUMN apple_original_transaction_id VARCHAR(255);
--
--CREATE INDEX idx_entitlements_provider ON entitlements (provider);
--CREATE INDEX idx_entitlements_external_sub ON entitlements (external_subscription_id);
--
---- 2. PAYMENTS: Add external transaction and product tracking for mobile stores
--ALTER TABLE payments ADD COLUMN external_transaction_id VARCHAR(255);
--ALTER TABLE payments ADD COLUMN product_id VARCHAR(255);
--
--CREATE INDEX idx_payments_external_txn ON payments (external_transaction_id);
--
---- 3. WEBHOOK_EVENTS: Add provider column for multi-provider webhook handling
--ALTER TABLE webhook_events ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'stripe';
--
--CREATE INDEX idx_webhook_events_provider ON webhook_events (provider);




-- =====================================================================
-- V43: Multi-Provider Payment Support
-- Adds provider tracking and external subscription identifiers
-- for Google Play Billing and Apple In-App Purchase support.
-- Backward compatible: existing Stripe data defaults to 'STRIPE'.
-- =====================================================================

-- 1. ENTITLEMENTS: Add provider and external subscription tracking
ALTER TABLE public.entitlements ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'STRIPE';
ALTER TABLE public.entitlements ADD COLUMN external_subscription_id VARCHAR(255);
ALTER TABLE public.entitlements ADD COLUMN apple_original_transaction_id VARCHAR(255);

CREATE INDEX idx_entitlements_provider ON public.entitlements (provider);
CREATE INDEX idx_entitlements_external_sub ON public.entitlements (external_subscription_id);

-- 2. PAYMENTS: Add external transaction and product tracking for mobile stores
ALTER TABLE public.payments ADD COLUMN external_transaction_id VARCHAR(255);
ALTER TABLE public.payments ADD COLUMN product_id VARCHAR(255);

CREATE INDEX idx_payments_external_txn ON public.payments (external_transaction_id);

-- 3. WEBHOOK_EVENTS: Add provider column for multi-provider webhook handling
ALTER TABLE public.webhook_events ADD COLUMN provider VARCHAR(20) NOT NULL DEFAULT 'stripe';

CREATE INDEX idx_webhook_events_provider ON public.webhook_events (provider);