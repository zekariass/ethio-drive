-- Simpler receipt labels and up-to-date examples on the pay-by-transfer form. Only the seeded texts are replaced:
-- a label or example an admin has edited stays as it is. The explanation of the old and the new CBE receipt is in
-- the app and the website (receiptGuide).
UPDATE payment_methods SET verification_params = (
    SELECT jsonb_agg(
        CASE p.item ->> 'label'
            WHEN 'የሲቢኢ ደረሰኝ ቁጥር ወይም ሊንክ (CBE reference number or receipt link)'
                THEN p.item || '{"label":"የ CBE ደረሰኝ ቁጥር ወይም URL (CBE reference number or receipt link)"}'::jsonb
            WHEN 'የከፈሉበት ሂሳብ የመጨረሻ 8 ቁጥሮች፣ ለFT ቁጥር ብቻ (Last 8 digits of the account you paid from, only with an FT number)'
                THEN p.item || '{"label":"የከፈሉበት የ CBE ሂሳብ የመጨረሻ 8 ቁጥሮች፣ ለ FT ቁጥር ብቻ (Last 8 digits of the CBE account you paid from, only with an FT number)"}'::jsonb
            ELSE p.item
        END ORDER BY p.pos)
    FROM jsonb_array_elements(verification_params) WITH ORDINALITY AS p(item, pos))
WHERE code = 'CBE_BANK_TRANSFER' AND jsonb_typeof(verification_params) = 'array' AND jsonb_array_length(verification_params) > 0;

UPDATE payment_methods SET verification_params = (
    SELECT jsonb_agg(
        CASE WHEN p.item ->> 'example' = 'CHK1A2B3C4' THEN p.item || '{"example":"DLQ666J37U"}'::jsonb ELSE p.item END
        ORDER BY p.pos)
    FROM jsonb_array_elements(verification_params) WITH ORDINALITY AS p(item, pos))
WHERE code = 'TELEBIRR' AND jsonb_typeof(verification_params) = 'array' AND jsonb_array_length(verification_params) > 0;
