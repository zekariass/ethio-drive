-- Referrals: approved partners (instructors, driving schools, influencers, ...) share a code; a learner who
-- uses it on their first paid purchase gets a discount, and the partner earns a commission once the payment
-- succeeds. Commissions are paid out by hand (bank / Telebirr) and marked paid in the back office.

CREATE TABLE referral_partners (
    id                  BIGSERIAL PRIMARY KEY,
    -- The partner's own Zey Drive account (for the partner page); NULL when an admin added someone without one.
    user_id             UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    code                VARCHAR(20)  NOT NULL UNIQUE,
    display_name        VARCHAR(120) NOT NULL,
    partner_type        VARCHAR(20)  NOT NULL DEFAULT 'other',
    status              VARCHAR(20)  NOT NULL DEFAULT 'pending',
    commission_percent  NUMERIC(5,2) NOT NULL DEFAULT 10,
    discount_percent    NUMERIC(5,2) NOT NULL DEFAULT 10,
    phone               VARCHAR(30),
    email               VARCHAR(255),
    social_link         VARCHAR(500),
    payout_details      TEXT,
    application_note    TEXT,
    admin_note          TEXT,
    approved_at         TIMESTAMPTZ,
    approved_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_referral_partner_status CHECK (status IN ('pending', 'approved', 'suspended', 'rejected')),
    CONSTRAINT chk_referral_partner_type CHECK (partner_type IN ('instructor', 'school', 'influencer', 'other')),
    CONSTRAINT chk_referral_partner_code CHECK (code ~ '^[A-Z0-9]{3,20}$'),
    CONSTRAINT chk_referral_partner_rates CHECK (commission_percent >= 0 AND commission_percent <= 100
        AND discount_percent >= 0 AND discount_percent <= 90)
);
CREATE INDEX idx_referral_partners_status ON referral_partners(status);

-- What a payment was charged because of a code, fixed when the payment starts (the receipt must match it).
ALTER TABLE payments ADD COLUMN referral_partner_id BIGINT REFERENCES referral_partners(id);
ALTER TABLE payments ADD COLUMN referral_code VARCHAR(20);
ALTER TABLE payments ADD COLUMN list_amount_minor BIGINT;           -- the price before the referral discount
ALTER TABLE payments ADD COLUMN referral_discount_minor BIGINT;     -- list_amount_minor - amount_minor
ALTER TABLE payments ADD COLUMN referral_commission_percent NUMERIC(5,2);
CREATE INDEX idx_payments_referral_partner ON payments(referral_partner_id) WHERE referral_partner_id IS NOT NULL;

-- Refunds (Back office → Payments → Refund): who refunded, why, and the reference of the money sent back.
ALTER TABLE payments ADD COLUMN refunded_by UUID;
ALTER TABLE payments ADD COLUMN refund_reason TEXT;
ALTER TABLE payments ADD COLUMN refund_reference VARCHAR(100);

CREATE TABLE referral_commissions (
    id                  BIGSERIAL PRIMARY KEY,
    partner_id          BIGINT       NOT NULL REFERENCES referral_partners(id),
    payment_id          BIGINT       NOT NULL UNIQUE REFERENCES payments(id),
    learner_user_id     UUID         NOT NULL REFERENCES users(id),
    base_amount_minor   BIGINT       NOT NULL,
    commission_percent  NUMERIC(5,2) NOT NULL,
    commission_minor    BIGINT       NOT NULL,
    status              VARCHAR(20)  NOT NULL DEFAULT 'owed',
    payout_reference    VARCHAR(120),
    paid_at             TIMESTAMPTZ,
    paid_by             UUID REFERENCES users(id) ON DELETE SET NULL,
    cancelled_at        TIMESTAMPTZ,
    cancel_reason       TEXT,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_referral_commission_status CHECK (status IN ('owed', 'paid', 'cancelled')),
    CONSTRAINT chk_referral_commission_amounts CHECK (base_amount_minor >= 0 AND commission_minor >= 0)
);
CREATE INDEX idx_referral_commissions_partner ON referral_commissions(partner_id, status);
-- A learner earns a partner one commission (their first purchase); a cancelled one does not count.
CREATE UNIQUE INDEX ux_referral_commissions_learner ON referral_commissions(learner_user_id) WHERE status <> 'cancelled';
