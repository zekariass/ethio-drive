-- Add GUEST to the sender_type check constraint in contact_messages
-- This allows guest users to send messages without authentication

-- Drop the existing check constraint
ALTER TABLE contact_messages
    DROP CONSTRAINT chk_contact_message_sender_type;

-- Add the updated check constraint with GUEST included
ALTER TABLE contact_messages
    ADD CONSTRAINT chk_contact_message_sender_type
    CHECK (sender_type IN ('USER', 'ADMIN', 'GUEST'));

-- Update comment
COMMENT ON COLUMN contact_messages.sender_type IS 'Type of sender: USER, ADMIN, or GUEST';
