-- V51__add_duration_months_to_subscription_packages.sql
-- Add duration_months column to subscription_packages for explicit month counts.
-- Do not calculate expiry by parsing the period string at runtime.

ALTER TABLE subscription_packages
    ADD COLUMN IF NOT EXISTS duration_months SMALLINT NULL;

-- Backfill duration_months from existing period values
UPDATE subscription_packages
SET duration_months = CASE
    WHEN period = '1_MONTH' THEN 1
    WHEN period = '2_MONTH' THEN 2
    WHEN period = '3_MONTH' THEN 3
    WHEN period = '6_MONTH' THEN 6
    WHEN period = '12_MONTH' THEN 12
    WHEN period = 'LIFETIME' THEN NULL
    WHEN period = 'MONTHLY' THEN 1
    WHEN period = 'YEARLY' THEN 12
    WHEN period = 'lifetime' THEN NULL
    ELSE NULL
END;

-- Add constraint: LIFETIME → NULL, time-limited → > 0
ALTER TABLE subscription_packages
    ADD CONSTRAINT chk_subscription_package_period
    CHECK (
        (period = 'LIFETIME' AND duration_months IS NULL)
        OR
        (
            period <> 'LIFETIME'
            AND duration_months IS NOT NULL
            AND duration_months > 0
        )
    );

COMMENT ON COLUMN subscription_packages.duration_months IS 'Explicit duration in months. NULL for LIFETIME. Used for entitlement expiry calculation.';
