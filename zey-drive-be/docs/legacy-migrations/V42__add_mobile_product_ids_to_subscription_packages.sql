---- Add mobile product IDs for Android and iOS in-app purchase mapping
--ALTER TABLE subscription_packages ADD COLUMN google_product_id VARCHAR(255);
--ALTER TABLE subscription_packages ADD COLUMN apple_product_id VARCHAR(255);


-- Add mobile product IDs for Android and iOS in-app purchase mapping
ALTER TABLE public.subscription_packages ADD COLUMN google_product_id VARCHAR(255);
ALTER TABLE public.subscription_packages ADD COLUMN apple_product_id VARCHAR(255);