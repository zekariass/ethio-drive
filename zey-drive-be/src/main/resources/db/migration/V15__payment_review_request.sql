-- A learner can ask an admin to check a transfer that the automatic check refused.
ALTER TABLE payments ADD COLUMN review_requested_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN review_request_note VARCHAR(500);

-- CBE: the old FT number needs the last 8 digits of the payer's account; the newer reference and the receipt
-- links do not. The apps ask for the digits only for an FT number, so the field stays optional here.
-- Links can be longer than the former limit of 64.
UPDATE payment_methods SET verification_params =
    '[{"name":"reference_number","label":"የሲቢኢ ደረሰኝ ቁጥር ወይም ሊንክ (CBE reference number or receipt link)","type":"string","required":true,"example":"FT24123ABCDE","min_length":10,"max_length":150},{"name":"account_suffix","label":"የከፈሉበት ሂሳብ የመጨረሻ 8 ቁጥሮች፣ ለFT ቁጥር ብቻ (Last 8 digits of the account you paid from, only with an FT number)","type":"number","required":false,"example":"23456789","min_length":8,"max_length":8}]'::jsonb
WHERE code = 'CBE_BANK_TRANSFER';
