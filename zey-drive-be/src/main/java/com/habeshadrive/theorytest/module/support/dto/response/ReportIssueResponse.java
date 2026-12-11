package com.habeshadrive.theorytest.module.support.dto.response;

import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportIssueResponse {
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionName;
    private Long questionId;
    private String questionText;
    private UUID userId;
    private ReportIssueType issueType;
    private String description;
    private ReportIssueStatus status;
    private String adminResponse;
    private UUID resolvedBy;
    private Instant resolvedAt;
    private Instant createdAt;
    private Instant updatedAt;
}
