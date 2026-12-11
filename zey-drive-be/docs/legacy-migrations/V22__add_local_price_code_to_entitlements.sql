-- Add local_price_code column to entitlements table
-- This field references the SubscriptionPackage.code to track which local subscription package was used

ALTER TABLE entitlements
ADD COLUMN local_price_code VARCHAR(50);

-- Add index for faster lookups
CREATE INDEX idx_entitlements_local_price_code ON entitlements(local_price_code);

-- Add comment to document the column purpose
COMMENT ON COLUMN entitlements.local_price_code IS 'Reference to SubscriptionPackage.code to identify which local subscription package was used';
