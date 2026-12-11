---- Create guest_sessions table for persistent guest session management
--CREATE TABLE guest_sessions (
--    id BIGSERIAL PRIMARY KEY,
--    guest_user_id UUID NOT NULL REFERENCES users(id),
--    refresh_token_hash VARCHAR(64) NOT NULL,
--    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
--    revoked_at TIMESTAMP WITH TIME ZONE,
--    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
--    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
--);
--
---- Indexes
--CREATE UNIQUE INDEX idx_guest_sessions_token_hash ON guest_sessions(refresh_token_hash);
--CREATE INDEX idx_guest_sessions_guest_user_id ON guest_sessions(guest_user_id);
--CREATE INDEX idx_guest_sessions_expires_at ON guest_sessions(expires_at);




-- Create guest_sessions table for persistent guest session management
CREATE TABLE public.guest_sessions (
    id BIGSERIAL PRIMARY KEY,
    guest_user_id UUID NOT NULL REFERENCES public.users(id),
    refresh_token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE UNIQUE INDEX idx_guest_sessions_token_hash ON public.guest_sessions(refresh_token_hash);
CREATE INDEX idx_guest_sessions_guest_user_id ON public.guest_sessions(guest_user_id);
CREATE INDEX idx_guest_sessions_expires_at ON public.guest_sessions(expires_at);