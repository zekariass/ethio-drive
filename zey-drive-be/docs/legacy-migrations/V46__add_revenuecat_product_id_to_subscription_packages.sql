-- Add RevenueCat product ID column for mapping RevenueCat products to local packages
ALTER TABLE public.subscription_packages ADD COLUMN revenuecat_product_id VARCHAR(255);

-- Partial unique index: ensures uniqueness only for non-null values
CREATE UNIQUE INDEX IF NOT EXISTS uq_subscription_packages_rc_product_id
ON public.subscription_packages (revenuecat_product_id)
WHERE revenuecat_product_id IS NOT NULL;
