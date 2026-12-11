-- Add guest support to contact_threads table
ALTER TABLE contact_threads
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN guest_email VARCHAR(255),
    ADD COLUMN guest_name VARCHAR(255);

-- Create index for guest_email
CREATE INDEX idx_contact_threads_guest_email ON contact_threads(guest_email);

-- Make sender_id nullable in contact_messages to support guest messages
ALTER TABLE contact_messages
    ALTER COLUMN sender_id DROP NOT NULL;

-- Add comments
COMMENT ON COLUMN contact_threads.user_id IS 'User ID for logged-in users, null for guests';
COMMENT ON COLUMN contact_threads.guest_email IS 'Email address for guest contacts';
COMMENT ON COLUMN contact_threads.guest_name IS 'Name for guest contacts';
COMMENT ON COLUMN contact_messages.sender_id IS 'Sender ID for USER/ADMIN, null for GUEST';

-- Add check constraint to ensure either userId or guestEmail is present
ALTER TABLE contact_threads
    ADD CONSTRAINT chk_contact_threads_user_or_guest
    CHECK (
        (user_id IS NOT NULL AND guest_email IS NULL AND guest_name IS NULL) OR
        (user_id IS NULL AND guest_email IS NOT NULL AND guest_name IS NOT NULL)
    );
