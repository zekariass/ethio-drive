-- The owner's account is an admin from the first start, so a new database has an admin who can sign in
-- to the website: with Google or the email code, no password. The address is the server setting
-- OWNER_ADMIN_EMAIL (not kept in this repository). Does nothing when it is empty or the account
-- already exists, so it never changes a role on a running system.
WITH owner AS (
    INSERT INTO users (email, auth_provider, role, email_verified)
    SELECT trim('${ownerAdminEmail}'), 'email', 'admin', TRUE
    WHERE trim('${ownerAdminEmail}') <> ''
      AND NOT EXISTS (SELECT 1 FROM users
                      WHERE lower(email) = lower(trim('${ownerAdminEmail}')) AND deleted_at IS NULL)
    RETURNING id
)
INSERT INTO user_jurisdictions (user_id, jurisdiction_id, is_active)
SELECT owner.id, j.id, TRUE
FROM owner, jurisdictions j
WHERE j.code = 'ET';
