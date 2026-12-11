-- V20__update_billing_period_format.sql
-- Update subscription_packages period column comment to reflect new flexible format

COMMENT ON COLUMN subscription_packages.period IS 'Billing period: flexible format with WEEK, MONTH, or YEAR (e.g., 1_WEEK, 2_MONTH, 1_YEAR)';
