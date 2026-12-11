-- V56__change_verification_duplicate_index.sql
-- Change the unique index from (payment_method_id, provider_transaction_id) to
-- (user_id, provider_transaction_id) to support re-verification with different
-- methods/packages for the same reference number by the same user.

-- Drop the old index
DROP INDEX IF EXISTS ux_payments_method_reference;

-- New unique index: one reference number per user (not per method)
-- This allows the same reference to be re-used with a different method/package
-- by the same user, while preventing duplicate submissions from different users.
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_user_reference
ON payments (user_id, provider_transaction_id)
WHERE provider_transaction_id IS NOT NULL
  AND payment_channel = 'MANUAL_TRANSFER';
