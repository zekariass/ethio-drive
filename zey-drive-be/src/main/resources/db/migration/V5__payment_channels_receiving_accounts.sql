-- =====================================================================================
-- V5: payment modes that can be switched on and off, the accounts learners pay into for
-- manual transfers (with per-field show/hide), and Veritas as the transfer verifier.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Payment modes (channels). A mode is offered only when it is enabled here AND enabled in
-- the backend config (app.billing.channels.*), AND it has at least one active method.
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_channel_settings (
    id              BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT      NOT NULL REFERENCES jurisdictions(id),
    channel         VARCHAR(30) NOT NULL,
    is_enabled      BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_channel_settings UNIQUE (jurisdiction_id, channel),
    CONSTRAINT chk_payment_channel_settings_channel CHECK (channel IN ('ONLINE_PAYMENT', 'MANUAL_TRANSFER'))
);

INSERT INTO payment_channel_settings (jurisdiction_id, channel, is_enabled)
SELECT j.id, c.channel, TRUE
FROM jurisdictions j
CROSS JOIN (VALUES ('ONLINE_PAYMENT'), ('MANUAL_TRANSFER')) AS c(channel)
ON CONFLICT (jurisdiction_id, channel) DO NOTHING;

-- -------------------------------------------------------------------------------------
-- Which Veritas check a manual method uses: TELEBIRR | CBE | CBE_BIRR | MPESA | DASHEN | ABYSSINIA.
-- -------------------------------------------------------------------------------------
ALTER TABLE payment_methods ADD COLUMN IF NOT EXISTS verification_rail VARCHAR(30);

UPDATE payment_methods SET verification_rail = 'TELEBIRR'  WHERE code = 'TELEBIRR'          AND verification_rail IS NULL;
UPDATE payment_methods SET verification_rail = 'CBE'       WHERE code = 'CBE_BANK_TRANSFER' AND verification_rail IS NULL;
UPDATE payment_methods SET verification_rail = 'CBE_BIRR'  WHERE code = 'CBE_BIRR'          AND verification_rail IS NULL;
UPDATE payment_methods SET verification_rail = 'MPESA'     WHERE code = 'MPESA'             AND verification_rail IS NULL;

-- The fields the learner fills in, per rail (what Veritas needs).
UPDATE payment_methods SET verification_params =
    '[{"name":"reference_number","label":"የቴሌብር የግብይት ቁጥር (Transaction number)","type":"string","required":true,"example":"CHK1A2B3C4","min_length":8,"max_length":20}]'::jsonb
WHERE code = 'TELEBIRR';
UPDATE payment_methods SET verification_params =
    '[{"name":"reference_number","label":"የደረሰኝ ቁጥር (Reference, FT…)","type":"string","required":true,"example":"FT24123ABCDE","min_length":10,"max_length":64},{"name":"account_suffix","label":"የከፈሉበት ሂሳብ የመጨረሻ 8 ቁጥሮች (Last 8 digits of the account you paid from)","type":"number","required":false,"example":"12345678","min_length":8,"max_length":8}]'::jsonb
WHERE code = 'CBE_BANK_TRANSFER';
UPDATE payment_methods SET verification_params =
    '[{"name":"reference_number","label":"የደረሰኝ ቁጥር (Receipt number)","type":"string","required":true,"example":"ABC1234567","min_length":8,"max_length":20},{"name":"phone_number","label":"የከፈሉበት ስልክ ቁጥር (Phone you paid from)","type":"phone","required":true,"example":"0911234567","min_length":10,"max_length":13}]'::jsonb
WHERE code = 'CBE_BIRR';
UPDATE payment_methods SET verification_params =
    '[{"name":"reference_number","label":"የኤም-ፔሳ የግብይት ቁጥር (Transaction ID)","type":"string","required":true,"example":"BHL1ABCDE2","min_length":8,"max_length":20}]'::jsonb
WHERE code = 'MPESA';

-- Account details now live in payment_receiving_accounts; keep the instructions short.
UPDATE payment_methods SET payment_instructions = '<p>የጥቅሉን ዋጋ በትክክል ወደሚከተለው የቴሌብር ቁጥር ይላኩ፤ ከዚያ የግብይት ቁጥሩን ያስገቡ።</p>' WHERE code = 'TELEBIRR';
UPDATE payment_methods SET payment_instructions = '<p>የጥቅሉን ዋጋ በትክክል ወደሚከተለው የኢትዮጵያ ንግድ ባንክ ሂሳብ ያስተላልፉ፤ ከዚያ የደረሰኙን ቁጥር ያስገቡ።</p>' WHERE code = 'CBE_BANK_TRANSFER';
UPDATE payment_methods SET payment_instructions = '<p>የጥቅሉን ዋጋ በትክክል በሲቢኢ ብር ወደሚከተለው ቁጥር ይላኩ፤ ከዚያ የደረሰኙን ቁጥር ያስገቡ።</p>' WHERE code = 'CBE_BIRR';
UPDATE payment_methods SET payment_instructions = '<p>የጥቅሉን ዋጋ በትክክል በኤም-ፔሳ ወደሚከተለው ቁጥር ይላኩ፤ ከዚያ የግብይት ቁጥሩን ያስገቡ።</p>' WHERE code = 'MPESA';

-- -------------------------------------------------------------------------------------
-- Accounts learners pay into. Each field has a show flag: hidden fields are never sent to
-- the app, but are still used to check that a verified payment reached our account.
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_receiving_accounts (
    id                       BIGSERIAL PRIMARY KEY,
    payment_method_id        BIGINT       NOT NULL REFERENCES payment_methods(id) ON DELETE CASCADE,
    label                    VARCHAR(100),
    bank_name                VARCHAR(100),
    account_holder_name      VARCHAR(150),
    account_number           VARCHAR(50),
    phone_number             VARCHAR(20),
    note                     TEXT,
    show_bank_name           BOOLEAN      NOT NULL DEFAULT TRUE,
    show_account_holder_name BOOLEAN      NOT NULL DEFAULT TRUE,
    show_account_number      BOOLEAN      NOT NULL DEFAULT TRUE,
    show_phone_number        BOOLEAN      NOT NULL DEFAULT TRUE,
    show_note                BOOLEAN      NOT NULL DEFAULT TRUE,
    is_active                BOOLEAN      NOT NULL DEFAULT TRUE,
    display_order            INTEGER      NOT NULL DEFAULT 0,
    created_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_receiving_account_has_target CHECK (account_number IS NOT NULL OR phone_number IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_receiving_accounts_method ON payment_receiving_accounts(payment_method_id, is_active, display_order);

-- PLACEHOLDER receiver data. Replace in the backoffice (Billing -> Payment methods) before
-- activating a manual method. Placeholder numbers can never match a real verified receipt.
INSERT INTO payment_receiving_accounts (payment_method_id, label, bank_name, account_holder_name, account_number,
                                        phone_number, show_bank_name, show_account_holder_name,
                                        show_account_number, show_phone_number, display_order)
SELECT pm.id, v.label, v.bank_name, v.holder, v.account_number, v.phone, v.show_bank, TRUE, v.show_account, v.show_phone, 0
FROM payment_methods pm
JOIN (VALUES
    ('TELEBIRR',          'Telebirr',                  NULL,                          'RECEIVER NAME PLACEHOLDER', NULL,            '0900000000', FALSE, FALSE, TRUE),
    ('CBE_BANK_TRANSFER', 'የኢትዮጵያ ንግድ ባንክ',          'Commercial Bank of Ethiopia', 'RECEIVER NAME PLACEHOLDER', '1000000000000', NULL,         TRUE,  TRUE,  FALSE),
    ('CBE_BIRR',          'CBE Birr',                  NULL,                          'RECEIVER NAME PLACEHOLDER', NULL,            '0900000000', FALSE, FALSE, TRUE),
    ('MPESA',             'M-Pesa',                    NULL,                          'RECEIVER NAME PLACEHOLDER', NULL,            '0700000000', FALSE, FALSE, TRUE)
) AS v(code, label, bank_name, holder, account_number, phone, show_bank, show_account, show_phone)
  ON v.code = pm.code
WHERE pm.payment_channel = 'MANUAL_TRANSFER'
  AND NOT EXISTS (SELECT 1 FROM payment_receiving_accounts a WHERE a.payment_method_id = pm.id);
