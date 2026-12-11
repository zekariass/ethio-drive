-- Create report_issues table
CREATE TABLE report_issues (
    id BIGSERIAL PRIMARY KEY,
    jurisdiction_id BIGINT NOT NULL REFERENCES jurisdictions(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    admin_response TEXT,
    resolved_by UUID,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_report_issue_status CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'))
);

-- Create indexes for report_issues
CREATE INDEX idx_report_issues_jurisdiction ON report_issues(jurisdiction_id);
CREATE INDEX idx_report_issues_question ON report_issues(question_id);
CREATE INDEX idx_report_issues_user ON report_issues(user_id);
CREATE INDEX idx_report_issues_status ON report_issues(status);
CREATE INDEX idx_report_issues_created_at ON report_issues(created_at);

-- Add comments
COMMENT ON TABLE report_issues IS 'User-reported issues with questions';
COMMENT ON COLUMN report_issues.status IS 'Status of the issue report: NEW, IN_PROGRESS, RESOLVED, CLOSED';
COMMENT ON COLUMN report_issues.admin_response IS 'Administrator response to the reported issue';
COMMENT ON COLUMN report_issues.resolved_by IS 'UUID of the admin who resolved the issue';
