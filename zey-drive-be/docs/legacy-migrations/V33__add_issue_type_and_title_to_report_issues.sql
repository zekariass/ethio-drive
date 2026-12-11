-- Add issue_type to report_issues table
ALTER TABLE report_issues
    ADD COLUMN issue_type VARCHAR(30) NOT NULL DEFAULT 'OTHER';

-- Create index for issue_type
CREATE INDEX idx_report_issues_issue_type ON report_issues(issue_type);

-- Add check constraint for issue_type
ALTER TABLE report_issues
    ADD CONSTRAINT chk_report_issue_type 
    CHECK (issue_type IN ('INCORRECT_ANSWER', 'UNCLEAR_QUESTION', 'TRANSLATION_ERROR', 'TECHNICAL_ERROR', 'OTHER'));

-- Remove default value from issue_type after adding column (for future inserts to require explicit value)
ALTER TABLE report_issues
    ALTER COLUMN issue_type DROP DEFAULT;

-- Add comment
COMMENT ON COLUMN report_issues.issue_type IS 'Type of issue: INCORRECT_ANSWER, UNCLEAR_QUESTION, TRANSLATION_ERROR, TECHNICAL_ERROR, OTHER';
