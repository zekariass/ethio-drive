-- V6__create_subscription_packages.sql
-- Create subscription_packages table for per-jurisdiction subscription offerings

CREATE TABLE subscription_packages (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    amount_minor INTEGER NOT NULL, -- Amount in smallest currency unit (cents)
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    period VARCHAR(20) NOT NULL, -- MONTHLY, QUARTERLY, SEMI_ANNUALLY, ANNUALLY
    stripe_price_id VARCHAR(255), -- Stripe Price ID for this package
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_subscription_packages_jurisdiction 
        FOREIGN KEY (jurisdiction_id) REFERENCES jurisdictions(id) ON DELETE CASCADE,
    CONSTRAINT uq_subscription_packages_code 
        UNIQUE (code),
    CONSTRAINT uq_subscription_packages_jurisdiction_period 
        UNIQUE (jurisdiction_id, period)
);

-- Indexes for efficient querying
CREATE INDEX idx_subscription_packages_jurisdiction ON subscription_packages(jurisdiction_id);
CREATE INDEX idx_subscription_packages_active ON subscription_packages(is_active);
CREATE INDEX idx_subscription_packages_code ON subscription_packages(code);

-- Add subscription_package_id to payments table
ALTER TABLE payments 
    ADD COLUMN subscription_package_id BIGINT,
    ADD CONSTRAINT fk_payments_subscription_package 
        FOREIGN KEY (subscription_package_id) REFERENCES subscription_packages(id) ON DELETE SET NULL;

CREATE INDEX idx_payments_subscription_package ON payments(subscription_package_id);

-- Comments
COMMENT ON TABLE subscription_packages IS 'Subscription package offerings per jurisdiction';
COMMENT ON COLUMN subscription_packages.amount_minor IS 'Amount in smallest currency unit (e.g., cents for USD)';
COMMENT ON COLUMN subscription_packages.period IS 'Billing period: MONTHLY, QUARTERLY, SEMI_ANNUALLY, ANNUALLY';
COMMENT ON COLUMN subscription_packages.stripe_price_id IS 'Stripe Price ID for recurring billing';
