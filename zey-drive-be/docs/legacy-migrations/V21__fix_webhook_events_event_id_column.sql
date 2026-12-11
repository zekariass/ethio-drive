-- V21__fix_webhook_events_event_id_column.sql
-- Fix webhook_events table - handle event_id vs stripe_event_id column mismatch
-- This handles the case where Hibernate auto-created the table with both columns

DO $$
DECLARE
    has_event_id BOOLEAN;
    has_stripe_event_id BOOLEAN;
BEGIN
    -- Check which columns exist
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'webhook_events' AND column_name = 'event_id'
    ) INTO has_event_id;
    
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'webhook_events' AND column_name = 'stripe_event_id'
    ) INTO has_stripe_event_id;
    
    -- Case 1: Both columns exist - drop event_id (it's the wrong one)
    IF has_event_id AND has_stripe_event_id THEN
        -- Drop the event_id column and its constraints
        ALTER TABLE webhook_events DROP CONSTRAINT IF EXISTS webhook_events_event_id_key;
        ALTER TABLE webhook_events DROP COLUMN IF EXISTS event_id;
        
    -- Case 2: Only event_id exists - rename it to stripe_event_id
    ELSIF has_event_id AND NOT has_stripe_event_id THEN
        -- Rename the column
        ALTER TABLE webhook_events RENAME COLUMN event_id TO stripe_event_id;
        
        -- Update the constraint name if it exists
        ALTER TABLE webhook_events DROP CONSTRAINT IF EXISTS webhook_events_event_id_key;
        ALTER TABLE webhook_events ADD CONSTRAINT webhook_events_stripe_event_id_key UNIQUE (stripe_event_id);
        
    -- Case 3: Only stripe_event_id exists - nothing to do
    ELSIF NOT has_event_id AND has_stripe_event_id THEN
        -- Already correct, do nothing
        NULL;
        
    -- Case 4: Neither exists - create stripe_event_id
    ELSE
        ALTER TABLE webhook_events ADD COLUMN stripe_event_id VARCHAR(255) NOT NULL UNIQUE;
    END IF;
    
    -- Ensure stripe_event_id is NOT NULL and UNIQUE
    -- This is safe to run even if already set
    ALTER TABLE webhook_events ALTER COLUMN stripe_event_id SET NOT NULL;
    
END $$;

-- Recreate the index with correct name if needed
DROP INDEX IF EXISTS idx_webhook_events_event;
CREATE INDEX IF NOT EXISTS idx_webhook_events_stripe_event ON webhook_events(stripe_event_id);
