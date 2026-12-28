-- The issue list. Staff log issues in the back office; learners report problems from the website and the app.
-- It builds on report_issues (question reports, which no client ever sent). Additive only, so the previous
-- backend still starts against this schema.

ALTER TABLE report_issues ALTER COLUMN jurisdiction_id DROP NOT NULL;
ALTER TABLE report_issues ALTER COLUMN question_id DROP NOT NULL;
ALTER TABLE report_issues ALTER COLUMN user_id DROP NOT NULL;          -- a visitor who is not signed in

-- an issue outlives the question it is about
ALTER TABLE report_issues DROP CONSTRAINT report_issues_question_id_fkey;
ALTER TABLE report_issues ADD CONSTRAINT report_issues_question_id_fkey
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE SET NULL;

ALTER TABLE report_issues
    ADD COLUMN title         VARCHAR(200) NOT NULL DEFAULT '',
    ADD COLUMN severity      VARCHAR(10)  NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN source        VARCHAR(12)  NOT NULL DEFAULT 'APP',
    ADD COLUMN reporter_role VARCHAR(20),
    ADD COLUMN assignee_id   UUID,
    ADD COLUMN contact       VARCHAR(255),
    ADD COLUMN page          VARCHAR(300),
    ADD COLUMN app_version   VARCHAR(20),
    ADD COLUMN platform      VARCHAR(20),
    ADD COLUMN language      VARCHAR(5);

UPDATE report_issues SET title = left(regexp_replace(description, '\s+', ' ', 'g'), 120);

ALTER TABLE report_issues DROP CONSTRAINT chk_report_issue_type;
ALTER TABLE report_issues
    ADD CONSTRAINT chk_report_issue_type CHECK (issue_type IN
        ('TECHNICAL_ERROR', 'INCORRECT_ANSWER', 'UNCLEAR_QUESTION', 'TRANSLATION_ERROR', 'CONTENT_ERROR',
         'PAYMENT', 'ACCOUNT', 'SUGGESTION', 'OTHER')),
    ADD CONSTRAINT chk_report_issue_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    ADD CONSTRAINT chk_report_issue_source CHECK (source IN ('BACKOFFICE', 'WEB', 'APP'));

CREATE INDEX idx_report_issues_created_at ON report_issues(created_at);
CREATE INDEX idx_report_issues_assignee ON report_issues(assignee_id);

-- Staff notes and the trail of changes on an issue
CREATE TABLE issue_notes (
    id         BIGSERIAL PRIMARY KEY,
    issue_id   BIGINT      NOT NULL REFERENCES report_issues(id) ON DELETE CASCADE,
    author_id  UUID        NOT NULL,
    change     BOOLEAN     NOT NULL DEFAULT FALSE,   -- true: written by the system about a change
    body       TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_issue_notes_issue ON issue_notes(issue_id);
