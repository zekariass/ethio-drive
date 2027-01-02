-- When the data of a deleted account was erased (AccountErasureService). NULL with deleted_at set: still to be
-- erased, which the nightly job does. Additive only, so the previous backend still starts against this schema.

ALTER TABLE users ADD COLUMN erased_at TIMESTAMPTZ;
CREATE INDEX idx_users_to_erase ON users(deleted_at) WHERE deleted_at IS NOT NULL AND erased_at IS NULL;
