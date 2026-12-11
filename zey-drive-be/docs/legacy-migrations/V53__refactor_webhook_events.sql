-- V53__refactor_webhook_events.sql
-- Refactor webhook_events into a provider-neutral inbound webhook/callback audit table.
-- Old Stripe-specific columns are retained for historical data.
-- New generic columns are added alongside.

ALTER TABLE webhook_events
    ADD COLUMN IF NOT EXISTS payment_id BIGINT NULL REFERENCES payments(id),
    ADD COLUMN IF NOT EXISTS payment_method_id BIGINT NULL REFERENCES payment_methods(id),
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS provider_code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS provider_event_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS raw_payload TEXT,
    ADD COLUMN IF NOT EXISTS signature_verified BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS processing_status VARCHAR(20) NOT NULL DEFAULT 'received';

-- Backfill new columns from existing data
UPDATE webhook_events
SET source_type = 'ONLINE_PAYMENT_GATEWAY',
    provider_code = COALESCE(provider, 'stripe'),
    provider_event_id = stripe_event_id,
    raw_payload = payload::text,
    processing_status = CASE WHEN processed = true THEN 'processed' ELSE 'received' END
WHERE source_type IS NULL;

-- Make new NOT NULL columns actually NOT NULL after backfill
ALTER TABLE webhook_events ALTER COLUMN source_type SET NOT NULL;
ALTER TABLE webhook_events ALTER COLUMN provider_code SET NOT NULL;
ALTER TABLE webhook_events ALTER COLUMN provider_event_id SET NOT NULL;
ALTER TABLE webhook_events ALTER COLUMN raw_payload SET NOT NULL;

-- Unique index on (provider_code, provider_event_id) for idempotency
CREATE UNIQUE INDEX IF NOT EXISTS ux_webhook_events_provider_event
    ON webhook_events(provider_code, provider_event_id);

-- Index for processing status
CREATE INDEX IF NOT EXISTS idx_webhook_events_processing_status
    ON webhook_events(processing_status);

-- Index for payment lookup
CREATE INDEX IF NOT EXISTS idx_webhook_events_payment
    ON webhook_events(payment_id)
    WHERE payment_id IS NOT NULL;

-- Index for source type
CREATE INDEX IF NOT EXISTS idx_webhook_events_source_type
    ON webhook_events(source_type);

COMMENT ON COLUMN webhook_events.source_type IS 'ONLINE_PAYMENT_GATEWAY or TRANSFER_VERIFIER';
COMMENT ON COLUMN webhook_events.provider_code IS 'Provider code: CHAPA, VERIFY_ET, VERIFY_LEUL_ET, etc.';
COMMENT ON COLUMN webhook_events.provider_event_id IS 'Unique event ID from the provider';
COMMENT ON COLUMN webhook_events.raw_payload IS 'Raw inbound callback body (TEXT)';
COMMENT ON COLUMN webhook_events.signature_verified IS 'Whether callback signature/authentication was verified';
COMMENT ON COLUMN webhook_events.processing_status IS 'received | processed | failed';
