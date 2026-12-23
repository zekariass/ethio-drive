-- Each time a device that the device limit signed out takes its seat back ("use the app here",
-- POST /license/lease with reclaim=true; CONTRACT §6). Reclaiming signs out another device, so without
-- a cap one paid account could be passed around any number of phones. The cap is
-- device.reclaims_per_30_days (default 3) reclaims per account in any 30 days.
CREATE TABLE device_reclaims (
    id           BIGSERIAL   PRIMARY KEY,
    user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_id    BIGINT      NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    reclaimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_device_reclaims_user ON device_reclaims(user_id, reclaimed_at DESC);

INSERT INTO system_config (jurisdiction_id, name, value)
SELECT j.id, 'device.reclaims_per_30_days', '3'
FROM jurisdictions j
WHERE j.code = 'ET'
ON CONFLICT (jurisdiction_id, name) DO NOTHING;
