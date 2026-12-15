-- Staff role for content editors (the code already used it, the constraint did not allow it),
-- and account deactivation by an admin. A deactivated account keeps its data but cannot sign in.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'data_entry'));

ALTER TABLE users ADD COLUMN deactivated_at TIMESTAMPTZ;
