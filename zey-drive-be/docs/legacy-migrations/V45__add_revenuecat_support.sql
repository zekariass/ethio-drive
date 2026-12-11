---- =====================================================================
---- V45: RevenueCat Webhook Support
---- Adds RevenueCat-specific columns to entitlements and creates
---- revenuecat_events table for idempotency and audit.
---- Backward compatible: all new columns are nullable.
---- =====================================================================
--
---- 1. ENTITLEMENTS: Add RevenueCat-specific tracking columns
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_app_user_id VARCHAR(255);
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_entitlement_id VARCHAR(255);
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_product_id VARCHAR(255);
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_store VARCHAR(50);
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_original_transaction_id VARCHAR(255);
--ALTER TABLE entitlements ADD COLUMN IF NOT EXISTS revenuecat_latest_event_id VARCHAR(255);
--
--CREATE INDEX IF NOT EXISTS idx_entitlements_rc_original_txn
--    ON entitlements (revenuecat_original_transaction_id);
--
---- 2. REVENUECAT_EVENTS: Dedicated table for webhook event idempotency and audit
--CREATE TABLE IF NOT EXISTS revenuecat_events (
--    id BIGSERIAL PRIMARY KEY,
--    revenuecat_event_id VARCHAR(255) NOT NULL UNIQUE,
--    app_user_id VARCHAR(255),
--    resolved_user_id UUID,
--    event_type VARCHAR(50) NOT NULL,
--    product_id VARCHAR(255),
--    entitlement_ids TEXT,
--    transaction_id VARCHAR(255),
--    original_transaction_id VARCHAR(255),
--    store VARCHAR(50),
--    environment VARCHAR(20),
--    purchased_at TIMESTAMPTZ,
--    expiration_at TIMESTAMPTZ,
--    price DECIMAL(10, 2),
--    currency VARCHAR(3),
--    processing_status VARCHAR(30) NOT NULL DEFAULT 'pending',
--    processing_error TEXT,
--    raw_payload TEXT NOT NULL,
--    processed_at TIMESTAMPTZ,
--    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
--    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
--);
--
--CREATE INDEX idx_rc_events_app_user_id ON revenuecat_events (app_user_id);
--CREATE INDEX idx_rc_events_resolved_user_id ON revenuecat_events (resolved_user_id);
--CREATE INDEX idx_rc_events_event_type ON revenuecat_events (event_type);
--CREATE INDEX idx_rc_events_processing_status ON revenuecat_events (processing_status);
--CREATE INDEX idx_rc_events_original_txn ON revenuecat_events (original_transaction_id);
--
--COMMENT ON TABLE revenuecat_events IS 'RevenueCat webhook events for idempotency, debugging, and audit';
--COMMENT ON COLUMN revenuecat_events.processing_status IS 'pending | processed | unresolved_user | unmapped_product | unsupported | failed';




-- =====================================================================
-- V45: RevenueCat Webhook Support
-- Adds RevenueCat-specific columns to entitlements and creates
-- revenuecat_events table for idempotency and audit.
-- Backward compatible: all new columns are nullable.
-- =====================================================================

-- 1. ENTITLEMENTS: Add RevenueCat-specific tracking columns
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_app_user_id VARCHAR(255);
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_entitlement_id VARCHAR(255);
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_product_id VARCHAR(255);
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_store VARCHAR(50);
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_original_transaction_id VARCHAR(255);
ALTER TABLE public.entitlements ADD COLUMN IF NOT EXISTS revenuecat_latest_event_id VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_entitlements_rc_original_txn
    ON public.entitlements (revenuecat_original_transaction_id);

-- 2. REVENUECAT_EVENTS: Dedicated table for webhook event idempotency and audit
CREATE TABLE IF NOT EXISTS public.revenuecat_events (
    id BIGSERIAL PRIMARY KEY,
    revenuecat_event_id VARCHAR(255) NOT NULL UNIQUE,
    app_user_id VARCHAR(255),
    resolved_user_id UUID,
    event_type VARCHAR(50) NOT NULL,
    product_id VARCHAR(255),
    entitlement_ids TEXT,
    transaction_id VARCHAR(255),
    original_transaction_id VARCHAR(255),
    store VARCHAR(50),
    environment VARCHAR(20),
    purchased_at TIMESTAMPTZ,
    expiration_at TIMESTAMPTZ,
    price DECIMAL(10, 2),
    currency VARCHAR(3),
    processing_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    processing_error TEXT,
    raw_payload TEXT NOT NULL,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rc_events_app_user_id ON public.revenuecat_events (app_user_id);
CREATE INDEX IF NOT EXISTS idx_rc_events_resolved_user_id ON public.revenuecat_events (resolved_user_id);
CREATE INDEX IF NOT EXISTS idx_rc_events_event_type ON public.revenuecat_events (event_type);
CREATE INDEX IF NOT EXISTS idx_rc_events_processing_status ON public.revenuecat_events (processing_status);
CREATE INDEX IF NOT EXISTS idx_rc_events_original_txn ON public.revenuecat_events (original_transaction_id);

COMMENT ON TABLE public.revenuecat_events IS 'RevenueCat webhook events for idempotency, debugging, and audit';
COMMENT ON COLUMN public.revenuecat_events.processing_status IS 'pending | processed | unresolved_user | unmapped_product | unsupported | failed';