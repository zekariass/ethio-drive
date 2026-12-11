---- V40: Add multi-auth support (guest, Google, Apple sign-in)
---- Make email and password nullable for guest and social auth users
--
--ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
--ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
--
---- Add auth_provider column if not exists
--DO $$
--BEGIN
--    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'auth_provider') THEN
--        ALTER TABLE users ADD COLUMN auth_provider VARCHAR(20) NOT NULL DEFAULT 'email';
--    END IF;
--END $$;
--
---- Add provider_id column if not exists
--DO $$
--BEGIN
--    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'provider_id') THEN
--        ALTER TABLE users ADD COLUMN provider_id VARCHAR(255);
--    END IF;
--END $$;
--
---- Add is_guest column if not exists
--DO $$
--BEGIN
--    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'is_guest') THEN
--        ALTER TABLE users ADD COLUMN is_guest BOOLEAN NOT NULL DEFAULT false;
--    END IF;
--END $$;
--
---- Add composite index for social provider lookup
--CREATE INDEX IF NOT EXISTS idx_users_auth_provider_provider_id ON users (auth_provider, provider_id);
--
---- Add index for guest user lookup
--CREATE INDEX IF NOT EXISTS idx_users_is_guest ON users (is_guest) WHERE is_guest = true;



-- V40: Add multi-auth support (guest, Google, Apple sign-in)
-- Make email and password nullable for guest and social auth users

ALTER TABLE public.users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.users ALTER COLUMN password DROP NOT NULL;

-- Add auth_provider column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users'
          AND column_name = 'auth_provider'
    ) THEN
        ALTER TABLE public.users ADD COLUMN auth_provider VARCHAR(20) NOT NULL DEFAULT 'email';
    END IF;
END $$;

-- Add provider_id column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users'
          AND column_name = 'provider_id'
    ) THEN
        ALTER TABLE public.users ADD COLUMN provider_id VARCHAR(255);
    END IF;
END $$;

-- Add is_guest column if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users'
          AND column_name = 'is_guest'
    ) THEN
        ALTER TABLE public.users ADD COLUMN is_guest BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;

-- Add composite index for social provider lookup
CREATE INDEX IF NOT EXISTS idx_users_auth_provider_provider_id
ON public.users (auth_provider, provider_id);

-- Add index for guest user lookup
CREATE INDEX IF NOT EXISTS idx_users_is_guest
ON public.users (is_guest)
WHERE is_guest = true;