-- V47: Account linking and soft-delete-aware uniqueness
-- This migration:
-- 1. Removes global unique email constraint (allows re-registration after soft delete)
-- 2. Creates partial unique indexes for active users only
-- 3. Adds auth_provider check constraint for linked account types
--
-- PRE-CHECK: Before applying, verify no duplicate active emails or provider_ids exist:
--
-- SELECT lower(email), COUNT(*)
-- FROM public.users
-- WHERE deleted_at IS NULL AND email IS NOT NULL
-- GROUP BY lower(email)
-- HAVING COUNT(*) > 1;
--
-- SELECT provider_id, COUNT(*)
-- FROM public.users
-- WHERE deleted_at IS NULL AND provider_id IS NOT NULL
-- GROUP BY provider_id
-- HAVING COUNT(*) > 1;
--
-- If duplicates are found, resolve them manually before running this migration.

-- 1. Remove the existing global unique email constraint
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_email_key;

-- 2. Drop the existing non-unique active email index (will be replaced)
DROP INDEX IF EXISTS idx_users_email_not_deleted;

-- 3. Create a unique partial index for active emails only (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_active_unique
ON public.users (lower(email))
WHERE deleted_at IS NULL AND email IS NOT NULL;

-- 4. Make provider_id unique for active users only
-- Drop any earlier provider-specific indexes if they exist
DROP INDEX IF EXISTS users_google_provider_active_unique;
DROP INDEX IF EXISTS users_apple_provider_active_unique;

-- Create one unique partial index for active provider IDs
CREATE UNIQUE INDEX IF NOT EXISTS users_provider_id_active_unique
ON public.users (provider_id)
WHERE deleted_at IS NULL AND provider_id IS NOT NULL;

-- 5. Keep the lookup index for auth_provider/provider_id
CREATE INDEX IF NOT EXISTS idx_users_auth_provider_provider_id
ON public.users USING btree (auth_provider, provider_id);

-- 6. Add check constraint for auth_provider values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_auth_provider_check'
  ) THEN
    ALTER TABLE public.users
    ADD CONSTRAINT users_auth_provider_check
    CHECK (
      auth_provider IN (
        'email',
        'google',
        'apple',
        'email_google',
        'email_apple',
        'guest'
      )
    );
  END IF;
END $$;
