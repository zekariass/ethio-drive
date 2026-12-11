-- V57__add_payment_verifications_and_expired_status.sql
-- Implements Verify.et full-integration schema changes:
--   1. Expand payments.status to include review_required and expired
--   2. Add verification audit / expiry columns to payments
--   3. Restore (payment_method_id, provider_transaction_id) dedup index on payments
--      (reverts the V56 user-scoped index back to method-scoped per guide §1.5)
--   4. Create payment_verifications table for per-attempt tracking and correlation

-- ============================================================
-- 1. EXPAND payments.status CHECK CONSTRAINT
-- ============================================================
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS chk_payment_status;

ALTER TABLE public.payments
  ADD CONSTRAINT chk_payment_status
  CHECK (
    status IN (
      'initiated',
      'pending',
      'verification_pending',
      'review_required',
      'succeeded',
      'expired',
      'failed',
      'refunded'
    )
  );

-- ============================================================
-- 2. ADD AUDIT / EXPIRY COLUMNS TO payments
-- ============================================================
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS verification_failure_code    varchar(80),
  ADD COLUMN IF NOT EXISTS verification_failure_details jsonb,
  ADD COLUMN IF NOT EXISTS verification_completed_at    timestamptz,
  ADD COLUMN IF NOT EXISTS expired_at                   timestamptz;

COMMENT ON COLUMN public.payments.verification_failure_code
  IS 'Machine-readable reason for the last verification terminal failure '
     '(e.g. amount_mismatch, settlement_unmatched, duplicate_receipt). '
     'Never expose to end users.';

COMMENT ON COLUMN public.payments.verification_failure_details
  IS 'Structured JSON details for the failure; access-controlled audit only.';

COMMENT ON COLUMN public.payments.verification_completed_at
  IS 'When the terminal Verify.et result was evaluated by applyTerminalVerification.';

COMMENT ON COLUMN public.payments.expired_at
  IS 'When the payment was transitioned to expired '
     '(payment_deadline_elapsed or transfer_too_old).';

-- ============================================================
-- 3. RECEIPT DEDUPLICATION INDEX ON payments
--    V56 used (user_id, provider_transaction_id).
--    The guide §1.5 requires (payment_method_id, provider_transaction_id)
--    so the same receipt cannot be used for two different payments on the
--    same bank/method, regardless of user.
-- ============================================================
DROP INDEX IF EXISTS ux_payments_user_reference;

CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_method_reference
  ON public.payments (payment_method_id, provider_transaction_id)
  WHERE provider_transaction_id IS NOT NULL
    AND payment_channel = 'MANUAL_TRANSFER'
    AND payment_method_id IS NOT NULL;

-- ============================================================
-- 4. CREATE payment_verifications TABLE
--    One row per Verify.et request attempt, correlated by verify_request_id.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.payment_verifications (
  id                          bigserial    PRIMARY KEY,
  payment_id                  bigint       NOT NULL
                                           REFERENCES public.payments(id)
                                           ON DELETE CASCADE,

  -- Which provider and bank this attempt targets.
  provider_code               varchar(50)  NOT NULL,  -- always 'verify_et'
  bank_code                   varchar(50)  NOT NULL,  -- cbe, telebirr, boa, …

  -- Stable key sent as Idempotency-Key to Verify.et.
  -- Format: billing-payment-{paymentId}-attempt-{verificationId}
  provider_idempotency_key    varchar(160) NOT NULL,

  -- Verify.et's requestId, populated from the initial response.
  verify_request_id           uuid         NULL,

  -- Client-supplied idempotency key to prevent browser double-submit.
  client_submission_key       varchar(160) NULL,

  -- Full request/response payloads for auditability.
  request_payload             jsonb        NOT NULL,
  initial_response_payload    jsonb        NULL,
  latest_result_payload       jsonb        NULL,

  -- Provider processing lifecycle.
  provider_processing_status  varchar(30)  NOT NULL DEFAULT 'created',
  provider_status             varchar(30)  NULL,   -- success | failed
  provider_verified           boolean      NULL,

  -- Extracted result fields from the terminal Verify.et response.
  canonical_transaction_id    varchar(255) NULL,
  verified_amount_minor       bigint       NULL,
  verified_currency           varchar(3)   NULL,
  provider_transaction_at     timestamptz  NULL,
  settlement_matched          boolean      NULL,
  settlement_ambiguous        boolean      NULL,
  settlement_match_confidence varchar(30)  NULL,
  settlement_match_reason     varchar(100) NULL,

  -- Terminal outcome applied by applyTerminalVerification.
  -- Examples: auto_succeeded, retryable_failure, review_required,
  --           provider_failed, duplicate_receipt, expired, bank_mismatch,
  --           amount_mismatch, settlement_unmatched, settlement_ambiguous
  terminal_outcome            varchar(40)  NULL,
  terminal_applied_at         timestamptz  NULL,
  error_code                  varchar(80)  NULL,
  error_message               text         NULL,

  created_at                  timestamptz  NOT NULL DEFAULT now(),
  updated_at                  timestamptz  NOT NULL DEFAULT now(),
  completed_at                timestamptz  NULL,

  CONSTRAINT chk_pv_processing_status
    CHECK (provider_processing_status IN (
      'created', 'submitted', 'queued', 'running', 'completed', 'failed', 'unknown'
    ))
);

-- Unique per stable provider idempotency key.
-- Prevents creating two Verify.et requests with the same key.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payment_verifications_provider_idempotency
  ON public.payment_verifications (provider_idempotency_key);

-- Unique per Verify.et requestId.
-- Allows fast O(1) lookup when a webhook or poller returns a requestId.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payment_verifications_verify_request_id
  ON public.payment_verifications (verify_request_id)
  WHERE verify_request_id IS NOT NULL;

-- Unique per (payment, client submission key).
-- Prevents the browser from creating two in-flight attempts for the same form submit.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payment_verifications_payment_client_submission
  ON public.payment_verifications (payment_id, client_submission_key)
  WHERE client_submission_key IS NOT NULL;

-- Only one in-flight Verify.et attempt allowed per payment at any time.
-- Blocks a second submit while one is created/submitted/queued/running.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payment_verifications_one_active_attempt
  ON public.payment_verifications (payment_id)
  WHERE provider_processing_status IN ('created', 'submitted', 'queued', 'running');

-- Performance: list all attempts for a payment, newest first.
CREATE INDEX IF NOT EXISTS idx_payment_verifications_payment
  ON public.payment_verifications (payment_id, created_at DESC);

-- Performance: look up by Verify.et requestId (webhook correlation).
CREATE INDEX IF NOT EXISTS idx_payment_verifications_request_id
  ON public.payment_verifications (verify_request_id)
  WHERE verify_request_id IS NOT NULL;

-- Performance: reconciliation poller finds active non-terminal attempts quickly.
CREATE INDEX IF NOT EXISTS idx_payment_verifications_active_poll
  ON public.payment_verifications (created_at)
  WHERE provider_processing_status IN ('submitted', 'queued', 'running', 'unknown');

COMMENT ON TABLE public.payment_verifications
  IS 'One row per Verify.et verification attempt for a manual-transfer payment. '
     'Provides durable correlation, retry protection, audit trail, and a single '
     'place to gate the applyTerminalVerification finalizer.';

COMMENT ON COLUMN public.payment_verifications.provider_idempotency_key
  IS 'Sent as Idempotency-Key to Verify.et. Never regenerated for the same attempt.';

COMMENT ON COLUMN public.payment_verifications.verify_request_id
  IS 'Verify.et requestId from the initial response. Used to correlate webhooks and polls.';

COMMENT ON COLUMN public.payment_verifications.terminal_outcome
  IS 'Result applied by applyTerminalVerification: auto_succeeded, retryable_failure, '
     'review_required, provider_failed, duplicate_receipt, expired, bank_mismatch, '
     'amount_mismatch, settlement_unmatched, settlement_ambiguous.';
