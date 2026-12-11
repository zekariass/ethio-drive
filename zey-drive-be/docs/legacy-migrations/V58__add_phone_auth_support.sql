-- V58: Add phone OTP authentication support
-- 1. Add nullable phone_number column to users
-- 2. Add 'phone' to auth_provider check constraint
-- 3. Create partial unique index so one active user owns one phone number

-- 1. Add phone_number column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users'
          AND column_name = 'phone_number'
    ) THEN
        ALTER TABLE public.users ADD COLUMN phone_number VARCHAR(15);
    END IF;
END $$;

-- 2. Update auth_provider check constraint to include 'phone'
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_auth_provider_check;

ALTER TABLE public.users
ADD CONSTRAINT users_auth_provider_check
CHECK (
  auth_provider IN (
    'email',
    'google',
    'apple',
    'email_google',
    'email_apple',
    'guest',
    'phone'
  )
);

-- 3. Partial unique index: one active user per phone number
CREATE UNIQUE INDEX IF NOT EXISTS users_phone_number_active_unique
ON public.users (phone_number)
WHERE deleted_at IS NULL AND phone_number IS NOT NULL;

-- 4. Lookup index for phone_number
CREATE INDEX IF NOT EXISTS idx_users_phone_number
ON public.users (phone_number);

-- 5. Create phone OTP storage table
CREATE TABLE IF NOT EXISTS phone_otps (
    id BIGSERIAL PRIMARY KEY,
    phone_number VARCHAR(15) NOT NULL,
    otp_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phone_otps_phone_number ON phone_otps (phone_number);
CREATE INDEX IF NOT EXISTS idx_phone_otps_expires_at ON phone_otps (expires_at);
