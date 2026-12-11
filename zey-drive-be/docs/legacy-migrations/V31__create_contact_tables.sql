-- Create contact_threads table
CREATE TABLE contact_threads (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    reference VARCHAR(8) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    subject VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_contact_thread_status CHECK (status IN ('NEW', 'READ', 'REPLIED', 'CLOSED'))
);

-- Create indexes for contact_threads
CREATE INDEX idx_contact_threads_user ON contact_threads(user_id);
CREATE INDEX idx_contact_threads_status ON contact_threads(status);
CREATE INDEX idx_contact_threads_reference ON contact_threads(reference);
CREATE INDEX idx_contact_threads_created_at ON contact_threads(created_at);

-- Create contact_messages table
CREATE TABLE contact_messages (
    id BIGSERIAL PRIMARY KEY,
    thread_id BIGINT NOT NULL REFERENCES contact_threads(id) ON DELETE CASCADE,
    sender_type VARCHAR(10) NOT NULL,
    sender_id UUID NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_contact_message_sender_type CHECK (sender_type IN ('USER', 'ADMIN'))
);

-- Create indexes for contact_messages
CREATE INDEX idx_contact_messages_thread ON contact_messages(thread_id);
CREATE INDEX idx_contact_messages_sender ON contact_messages(sender_id);
CREATE INDEX idx_contact_messages_created_at ON contact_messages(created_at);

-- Add comments
COMMENT ON TABLE contact_threads IS 'Contact message threads between users and administrators';
COMMENT ON TABLE contact_messages IS 'Individual messages within contact threads';
COMMENT ON COLUMN contact_threads.reference IS '8-digit unique reference number for the thread';
COMMENT ON COLUMN contact_threads.status IS 'Status of the thread: NEW, READ, REPLIED, CLOSED';
COMMENT ON COLUMN contact_messages.sender_type IS 'Type of sender: USER or ADMIN';
