-- Pictures attached to an issue (screenshots). The files are in object storage under issues/, which is not
-- served publicly; staff read them through the API.

CREATE TABLE issue_images (
    id           BIGSERIAL PRIMARY KEY,
    issue_id     BIGINT       NOT NULL REFERENCES report_issues(id) ON DELETE CASCADE,
    storage_key  VARCHAR(200) NOT NULL UNIQUE,
    size_bytes   INT          NOT NULL,
    width        INT          NOT NULL,
    height       INT          NOT NULL,
    uploaded_by  UUID,                                    -- NULL: a visitor who is not signed in
    by_staff     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_issue_images_issue ON issue_images(issue_id);
CREATE INDEX idx_issue_images_learner_day ON issue_images(created_at) WHERE NOT by_staff;
