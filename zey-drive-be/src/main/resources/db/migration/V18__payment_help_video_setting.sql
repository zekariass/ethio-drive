-- YouTube link of the "how to pay and verify" video on the pay-by-transfer screen (app and website).
-- Editable in Back office → Settings → Payments; empty = no video is shown.
INSERT INTO system_config (jurisdiction_id, name, value)
SELECT j.id, 'payment.help_video_url', ''
FROM jurisdictions j
WHERE j.code = 'ET'
ON CONFLICT (jurisdiction_id, name) DO NOTHING;
