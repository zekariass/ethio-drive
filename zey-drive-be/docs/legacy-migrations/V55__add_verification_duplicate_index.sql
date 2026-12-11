-- V55__add_verification_duplicate_index.sql
-- Add unique index on (provider_transaction_id, payment_method_id) to prevent
-- duplicate manual transfer verification submissions with the same reference number.

-- Partial unique index: one reference number per payment method
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_method_reference
ON payments (payment_method_id, provider_transaction_id)
WHERE provider_transaction_id IS NOT NULL
  AND payment_channel = 'MANUAL_TRANSFER';
