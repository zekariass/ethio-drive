-- V5__fix_webhook_events_payload.sql
-- Fix webhook_events payload column type from JSONB to TEXT

-- Change payload column from JSONB to TEXT
ALTER TABLE webhook_events 
    ALTER COLUMN payload TYPE TEXT;

-- Update comment
COMMENT ON COLUMN webhook_events.payload IS 'JSON payload stored as text string';
