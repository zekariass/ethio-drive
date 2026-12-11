-- Add Stripe coupon ID to subscription_packages for checkout discount support
ALTER TABLE subscription_packages
    ADD COLUMN IF NOT EXISTS stripe_coupon_id VARCHAR(255);
