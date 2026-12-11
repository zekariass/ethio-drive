-- V49__create_payment_methods.sql
-- Create payment_methods table for provider-neutral payment channel/method management.
-- Supports ONLINE_PAYMENT (one active globally) and MANUAL_TRANSFER methods.

CREATE TABLE payment_methods (
    id BIGSERIAL PRIMARY KEY,

    jurisdiction_id BIGINT NOT NULL
        REFERENCES jurisdictions(id),

    code VARCHAR(50) NOT NULL,
    display_name VARCHAR(100) NOT NULL,

    payment_channel VARCHAR(30) NOT NULL,
    provider_code VARCHAR(50) NULL,

    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,

    payment_instructions TEXT NULL,

    verification_params JSONB NULL,
    expected_settlement_context JSONB NULL,

    supports_online_verification BOOLEAN NOT NULL DEFAULT false,
    supports_manual_review BOOLEAN NOT NULL DEFAULT true,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_payment_methods_jurisdiction_code
        UNIQUE (jurisdiction_id, code),

    CONSTRAINT chk_payment_methods_channel
        CHECK (payment_channel IN ('ONLINE_PAYMENT', 'MANUAL_TRANSFER'))
);

-- Partial unique index: at most one active ONLINE_PAYMENT method globally
CREATE UNIQUE INDEX ux_one_active_online_payment_method
ON payment_methods (payment_channel)
WHERE payment_channel = 'ONLINE_PAYMENT'
  AND is_active = true;

-- Indexes for efficient querying
CREATE INDEX idx_payment_methods_jurisdiction ON payment_methods(jurisdiction_id);
CREATE INDEX idx_payment_methods_channel_active ON payment_methods(payment_channel, is_active);
CREATE INDEX idx_payment_methods_display_order ON payment_methods(display_order);

-- ============================================
-- SEED DATA
-- Seed Chapa as the one active ONLINE_PAYMENT method (for ET jurisdiction only).
-- Seed Telebirr, CBE Bank Transfer, CBE Birr, M-Pesa as MANUAL_TRANSFER methods.
-- ============================================

-- Chapa (ONLINE_PAYMENT) — only for Ethiopia jurisdiction
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active, payment_instructions, verification_params, expected_settlement_context, supports_online_verification, supports_manual_review)
SELECT j.id, 'CHAPA', 'Chapa', 'ONLINE_PAYMENT', 'CHAPA', 0, true, NULL, NULL, NULL, false, false
FROM jurisdictions j WHERE j.code = 'ET';

-- Telebirr (MANUAL_TRANSFER)
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active, payment_instructions, verification_params, expected_settlement_context, supports_online_verification, supports_manual_review)
SELECT j.id, 'TELEBIRR', 'Telebirr', 'MANUAL_TRANSFER', NULL, 1, true,
'<p>Send money to Telebirr account 0912345678 in the name of Qaliye Technology PLC.</p>',
'[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]'::jsonb,
'{"expected_receiver_name":"Qaliye Technology PLC","expected_receiver_account":"0912345678","expected_rail_code":"TELEBIRR"}'::jsonb,
true, true
FROM jurisdictions j WHERE j.code = 'ET';

-- CBE Bank Transfer (MANUAL_TRANSFER)
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active, payment_instructions, verification_params, expected_settlement_context, supports_online_verification, supports_manual_review)
SELECT j.id, 'CBE_BANK_TRANSFER', 'CBE Bank Transfer', 'MANUAL_TRANSFER', NULL, 2, true,
'<p>Transfer to Commercial Bank of Ethiopia account 1000123456789 in the name of Qaliye Technology PLC.</p>',
'[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]'::jsonb,
'{"expected_receiver_name":"Qaliye Technology PLC","expected_receiver_account":"1000123456789","expected_bank_code":"CBE","expected_rail_code":"BANK_TRANSFER"}'::jsonb,
true, true
FROM jurisdictions j WHERE j.code = 'ET';

-- CBE Birr (MANUAL_TRANSFER)
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active, payment_instructions, verification_params, expected_settlement_context, supports_online_verification, supports_manual_review)
SELECT j.id, 'CBE_BIRR', 'CBE Birr', 'MANUAL_TRANSFER', NULL, 3, true,
'<p>Send money via CBE Birr to account 0912345678 in the name of Qaliye Technology PLC.</p>',
'[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]'::jsonb,
'{"expected_receiver_name":"Qaliye Technology PLC","expected_receiver_account":"0912345678","expected_rail_code":"CBE_BIRR"}'::jsonb,
true, true
FROM jurisdictions j WHERE j.code = 'ET';

-- M-Pesa (MANUAL_TRANSFER)
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order, is_active, payment_instructions, verification_params, expected_settlement_context, supports_online_verification, supports_manual_review)
SELECT j.id, 'MPESA', 'M-Pesa', 'MANUAL_TRANSFER', NULL, 4, true,
'<p>Send money via M-Pesa to account 0712345678 in the name of Qaliye Technology PLC.</p>',
'[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]'::jsonb,
'{"expected_receiver_name":"Qaliye Technology PLC","expected_receiver_account":"0712345678","expected_rail_code":"MPESA"}'::jsonb,
true, true
FROM jurisdictions j WHERE j.code = 'ET';

COMMENT ON TABLE payment_methods IS 'Provider-neutral payment methods per jurisdiction (ONLINE_PAYMENT or MANUAL_TRANSFER)';
COMMENT ON COLUMN payment_methods.payment_channel IS 'ONLINE_PAYMENT or MANUAL_TRANSFER';
COMMENT ON COLUMN payment_methods.provider_code IS 'Provider code for online payment (e.g., CHAPA) or verifier (null for manual)';
COMMENT ON COLUMN payment_methods.verification_params IS 'Safe frontend metadata for dynamic verification form (JSONB array)';
COMMENT ON COLUMN payment_methods.expected_settlement_context IS 'Private server-only expected receiver/account/bank/rail data. Never expose to users.';
