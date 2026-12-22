-- Who changed which content, and what an admin still has to check.
-- Every back-office content write adds one row. needs_review is true for edits by content staff
-- (data_entry) that go live at once (book sections, traffic signs); an admin marks them checked.
-- Questions are reviewed through their own status (in_review), so their rows are history only.
CREATE TABLE content_changes (
    id              BIGSERIAL PRIMARY KEY,
    entity_type     VARCHAR(30)  NOT NULL,
    entity_id       BIGINT,
    entity_label    VARCHAR(200),
    action          VARCHAR(30)  NOT NULL,
    summary         VARCHAR(1000),
    changed_by      UUID,
    changed_by_role VARCHAR(20),
    changed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    needs_review    BOOLEAN      NOT NULL DEFAULT FALSE,
    reviewed_by     UUID,
    reviewed_at     TIMESTAMPTZ
);
CREATE INDEX idx_content_changes_entity ON content_changes(entity_type, entity_id);
CREATE INDEX idx_content_changes_pending ON content_changes(needs_review, reviewed_at);
CREATE INDEX idx_content_changes_changed_at ON content_changes(changed_at);
