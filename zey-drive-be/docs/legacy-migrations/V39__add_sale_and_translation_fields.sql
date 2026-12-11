-- Add sale and translation fields to subscription_packages
ALTER TABLE subscription_packages
    ADD COLUMN IF NOT EXISTS sale_type VARCHAR(20) NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS sale_value DECIMAL(10, 2),
    ADD COLUMN IF NOT EXISTS sale_expire_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS with_translation BOOLEAN NOT NULL DEFAULT TRUE;

-- Add sale and translation fields to entitlements
ALTER TABLE entitlements
    ADD COLUMN IF NOT EXISTS sale_type_applied VARCHAR(20) NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS sale_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS with_translation BOOLEAN NOT NULL DEFAULT TRUE;
