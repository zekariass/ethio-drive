-- Rename revenuecat_product_id to revenuecat_package_id in subscription_packages table
-- The package ID from RevenueCat is consistent across Apple and Google platforms

-- Drop old unique index
DROP INDEX IF EXISTS uq_subscription_packages_rc_product_id;

-- Rename column
ALTER TABLE public.subscription_packages RENAME COLUMN revenuecat_product_id TO revenuecat_package_id;

-- Create new unique index with updated name
CREATE UNIQUE INDEX IF NOT EXISTS uq_subscription_packages_rc_package_id
ON public.subscription_packages (revenuecat_package_id)
WHERE revenuecat_package_id IS NOT NULL;
