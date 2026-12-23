-- Packages measured in days (period N_DAY, for example 7_DAY for a week), next to the month-based ones.
-- A package has either duration_months or duration_days, never both; LIFETIME has neither.
-- Payments copy the length at checkout, so a later edit of the package does not change what was bought.

ALTER TABLE subscription_packages ADD COLUMN duration_days SMALLINT;
ALTER TABLE payments ADD COLUMN duration_days_snapshot SMALLINT;

ALTER TABLE subscription_packages DROP CONSTRAINT chk_subscription_package_period;
ALTER TABLE subscription_packages ADD CONSTRAINT chk_subscription_package_period CHECK (
    (period = 'LIFETIME' AND duration_months IS NULL AND duration_days IS NULL)
    OR (period <> 'LIFETIME' AND duration_days IS NULL AND duration_months IS NOT NULL AND duration_months > 0)
    OR (period <> 'LIFETIME' AND duration_months IS NULL AND duration_days IS NOT NULL AND duration_days > 0));
