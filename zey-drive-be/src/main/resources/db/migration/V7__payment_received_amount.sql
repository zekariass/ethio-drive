-- What the business actually received for a payment, when an admin approves a flagged payment
-- whose amount differs from the price. NULL = the full price (amount_minor) was received.
-- Revenue reports count COALESCE(received_amount_minor, amount_minor).
ALTER TABLE payments ADD COLUMN IF NOT EXISTS received_amount_minor BIGINT;
ALTER TABLE payments DROP CONSTRAINT IF EXISTS chk_payments_received_amount_positive;
ALTER TABLE payments ADD CONSTRAINT chk_payments_received_amount_positive
    CHECK (received_amount_minor IS NULL OR received_amount_minor > 0);
