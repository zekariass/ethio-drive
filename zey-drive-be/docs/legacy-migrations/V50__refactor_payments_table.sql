-- V50__refactor_payments_table.sql
-- Refactor payments table: add generic columns, snapshots, references, constraints, and indexes.
-- Old Stripe-specific columns are retained for historical data preservation.
-- New columns are added alongside; code will use new columns going forward.

-- ============================================
-- 1. ADD NEW COLUMNS
-- ============================================

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(50) UNIQUE,
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100),
    ADD COLUMN IF NOT EXISTS payment_channel VARCHAR(30),
    ADD COLUMN IF NOT EXISTS payment_method_id BIGINT REFERENCES payment_methods(id),
    ADD COLUMN IF NOT EXISTS amount_minor BIGINT,
    ADD COLUMN IF NOT EXISTS verification_mode VARCHAR(30),
    ADD COLUMN IF NOT EXISTS subscription_period_snapshot VARCHAR(20),
    ADD COLUMN IF NOT EXISTS duration_months_snapshot SMALLINT,
    ADD COLUMN IF NOT EXISTS payment_instruction_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS verification_context_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS verification_submission_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS gateway_reference VARCHAR(255),
    ADD COLUMN IF NOT EXISTS provider_transaction_id VARCHAR(255),
    ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id),
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS review_note TEXT;

-- ============================================
-- 2. BACKFILL amount_minor FROM existing amount (DECIMAL(10,2) → cents)
-- ============================================

UPDATE payments
SET amount_minor = ROUND(amount * 100)
WHERE amount_minor IS NULL AND amount IS NOT NULL;

-- ============================================
-- 3. BACKFILL payment_channel for existing payments
-- ============================================

UPDATE payments
SET payment_channel = 'ONLINE_PAYMENT'
WHERE payment_channel IS NULL
  AND (provider = 'stripe' OR provider IS NULL OR stripe_session_id IS NOT NULL);

UPDATE payments
SET payment_channel = 'MANUAL_TRANSFER'
WHERE payment_channel IS NULL
  AND provider IN ('google_play', 'app_store', 'revenuecat');

-- Set any remaining NULLs to ONLINE_PAYMENT as a safe default
UPDATE payments SET payment_channel = 'ONLINE_PAYMENT' WHERE payment_channel IS NULL;

-- ============================================
-- 4. BACKFILL subscription_period_snapshot from existing data
-- ============================================

UPDATE payments p
SET subscription_period_snapshot = sp.period,
    duration_months_snapshot = CASE
        WHEN sp.period = '1_MONTH' THEN 1
        WHEN sp.period = '2_MONTH' THEN 2
        WHEN sp.period = '3_MONTH' THEN 3
        WHEN sp.period = '6_MONTH' THEN 6
        WHEN sp.period = '12_MONTH' THEN 12
        WHEN sp.period = 'LIFETIME' THEN NULL
        ELSE NULL
    END
FROM subscription_packages sp
WHERE p.subscription_package_id = sp.id
  AND p.subscription_period_snapshot IS NULL;

-- Fallback: set default period for any remaining NULLs (legacy payments without package link)
UPDATE payments
SET subscription_period_snapshot = '1_MONTH',
    duration_months_snapshot = 1
WHERE subscription_period_snapshot IS NULL;

-- ============================================
-- 5. MAKE COLUMNS NOT NULL (after backfill)
-- ============================================

-- First, generate payment_reference for any existing rows that don't have one
UPDATE payments
SET payment_reference = 'LEGACY-' || id::text
WHERE payment_reference IS NULL;

ALTER TABLE payments ALTER COLUMN payment_reference SET NOT NULL;
ALTER TABLE payments ALTER COLUMN payment_channel SET NOT NULL;
ALTER TABLE payments ALTER COLUMN amount_minor SET NOT NULL;
ALTER TABLE payments ALTER COLUMN subscription_period_snapshot SET NOT NULL;

-- ============================================
-- 6. ADD CONSTRAINTS
-- ============================================

-- Drop old status check constraint (if exists) and add new one with expanded statuses
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT chk_payment_status
    CHECK (status IN (
        'initiated',
        'pending',
        'verification_pending',
        'succeeded',
        'failed',
        'refunded'
    ));

-- Payment channel check
ALTER TABLE payments ADD CONSTRAINT chk_payment_channel
    CHECK (payment_channel IN ('ONLINE_PAYMENT', 'MANUAL_TRANSFER'));

-- Online payments must have a payment_method_id
-- First, ensure at least one active ONLINE_PAYMENT method exists
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active)
SELECT j.id, 'CHAPA_FALLBACK', 'Chapa', 'ONLINE_PAYMENT', 'CHAPA', 0, true
FROM jurisdictions j
WHERE NOT EXISTS (
    SELECT 1 FROM payment_methods WHERE payment_channel = 'ONLINE_PAYMENT' AND is_active = true
)
ORDER BY j.id
LIMIT 1;

-- Backfill legacy ONLINE_PAYMENT rows with the active ONLINE_PAYMENT method
UPDATE payments
SET payment_method_id = (
    SELECT id FROM payment_methods
    WHERE payment_channel = 'ONLINE_PAYMENT' AND is_active = true
    LIMIT 1
)
WHERE payment_channel = 'ONLINE_PAYMENT'
  AND payment_method_id IS NULL;

ALTER TABLE payments ADD CONSTRAINT chk_payment_method_required_for_online
    CHECK (
        payment_method_id IS NOT NULL
        OR payment_channel = 'MANUAL_TRANSFER'
    );

-- ============================================
-- 7. ADD INDEXES
-- ============================================

-- User + idempotency key (for deduplication)
CREATE INDEX IF NOT EXISTS idx_payments_user_idempotency
    ON payments(user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- User + status (for filtering)
CREATE INDEX IF NOT EXISTS idx_payments_user_status
    ON payments(user_id, status);

-- Subscription package
CREATE INDEX IF NOT EXISTS idx_payments_subscription_package
    ON payments(subscription_package_id);

-- Payment method + provider transaction ID (for dedup)
CREATE INDEX IF NOT EXISTS idx_payments_provider_txn
    ON payments(provider_transaction_id)
    WHERE provider_transaction_id IS NOT NULL;

-- Gateway reference
CREATE INDEX IF NOT EXISTS idx_payments_gateway_ref
    ON payments(gateway_reference)
    WHERE gateway_reference IS NOT NULL;

-- Payment method ID
CREATE INDEX IF NOT EXISTS idx_payments_payment_method
    ON payments(payment_method_id)
    WHERE payment_method_id IS NOT NULL;

-- Reviewed by (admin audit)
CREATE INDEX IF NOT EXISTS idx_payments_reviewed_by
    ON payments(reviewed_by)
    WHERE reviewed_by IS NOT NULL;

-- ============================================
-- 8. COMMENTS
-- ============================================

COMMENT ON COLUMN payments.payment_reference IS 'Server-generated unique payment reference';
COMMENT ON COLUMN payments.idempotency_key IS 'Client-supplied idempotency key for deduplication';
COMMENT ON COLUMN payments.payment_channel IS 'ONLINE_PAYMENT or MANUAL_TRANSFER';
COMMENT ON COLUMN payments.payment_method_id IS 'FK to payment_methods; null for manual until user selects method';
COMMENT ON COLUMN payments.amount_minor IS 'Amount in integer minor units (cents). Never use floating-point.';
COMMENT ON COLUMN payments.verification_mode IS 'How verification was performed: automatic or admin_review';
COMMENT ON COLUMN payments.subscription_period_snapshot IS 'Immutable snapshot of package period at payment creation';
COMMENT ON COLUMN payments.duration_months_snapshot IS 'Immutable snapshot of duration months at payment creation';
COMMENT ON COLUMN payments.payment_instruction_snapshot IS 'Safe user-facing manual payment instructions snapshot';
COMMENT ON COLUMN payments.verification_context_snapshot IS 'Private server-only settlement context snapshot. Never expose to users.';
COMMENT ON COLUMN payments.verification_submission_snapshot IS 'Immutable user verification submission snapshot. Never expose to standard users.';
COMMENT ON COLUMN payments.gateway_reference IS 'Hosted checkout/session reference from online gateway';
COMMENT ON COLUMN payments.provider_transaction_id IS 'Transaction ID from provider or verifier';
COMMENT ON COLUMN payments.payment_expires_at IS 'When the payment window expires (for manual transfer deadline)';
COMMENT ON COLUMN payments.reviewed_by IS 'Admin user UUID who reviewed this payment';
COMMENT ON COLUMN payments.reviewed_at IS 'When admin reviewed this payment';
COMMENT ON COLUMN payments.review_note IS 'Admin review note for approve/reject';
