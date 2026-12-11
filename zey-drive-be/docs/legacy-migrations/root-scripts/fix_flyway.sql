-- Remove the failed V21 migration from Flyway history
DELETE FROM flyway_schema_history WHERE version = '21';

-- Fix the webhook_events table - drop ALL incorrect columns created by Hibernate
ALTER TABLE webhook_events DROP CONSTRAINT IF EXISTS webhook_events_event_id_key;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS event_id;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS provider;
ALTER TABLE webhook_events DROP COLUMN IF EXISTS status;

-- Ensure stripe_event_id has the correct constraints
ALTER TABLE webhook_events ALTER COLUMN stripe_event_id SET NOT NULL;

-- Recreate index if needed
DROP INDEX IF EXISTS idx_webhook_events_event;
CREATE INDEX IF NOT EXISTS idx_webhook_events_stripe_event ON webhook_events(stripe_event_id);
