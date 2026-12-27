-- Co-owners: content staff who may also read the revenue totals. No access to users, payments, prices,
-- payment methods, settings or releases.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'data_entry', 'co_owner'));
