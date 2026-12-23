-- How old a bank / Telebirr transfer may be when its receipt is checked (and how long a started
-- payment stays open), in hours. Editable in Back office → Settings; the server falls back to
-- BILLING_MAX_TRANSFER_AGE_HOURS when the key is missing or not 1..720.
INSERT INTO system_config (jurisdiction_id, name, value)
SELECT j.id, 'payment.max_transfer_age_hours', '48'
FROM jurisdictions j
WHERE j.code = 'ET'
ON CONFLICT (jurisdiction_id, name) DO NOTHING;
