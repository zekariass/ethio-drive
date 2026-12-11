-- V23__update_entitlements_billing_period_constraint.sql
-- Update the billing_period check constraint to allow flexible period formats
-- This supports formats like: 1_WEEK, 2_WEEK, 1_MONTH, 2_MONTH, 3_MONTH, 6_MONTH, 1_YEAR, etc.

-- Drop the old constraint
ALTER TABLE entitlements DROP CONSTRAINT IF EXISTS entitlements_billing_period_check;

-- Add new flexible constraint that allows the new format
-- Pattern: {number}_{WEEK|MONTH|YEAR} or legacy values (monthly, yearly, lifetime)
ALTER TABLE entitlements ADD CONSTRAINT entitlements_billing_period_check 
    CHECK (
        billing_period ~ '^[0-9]+_(WEEK|MONTH|YEAR)$' OR 
        billing_period IN ('monthly', 'yearly', 'lifetime')
    );

-- Add comment to document the new format
COMMENT ON COLUMN entitlements.billing_period IS 'Billing period: flexible format with WEEK, MONTH, or YEAR (e.g., 1_WEEK, 2_MONTH, 1_YEAR) or legacy values (monthly, yearly, lifetime)';
