package com.habeshadrive.theorytest.module.support.dto.request;

import com.habeshadrive.theorytest.module.support.domain.ReportIssueType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateReportIssueRequest {

    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;

    @NotNull(message = "Question ID is required")
    private Long questionId;

    @NotNull(message = "Issue type is required")
    private ReportIssueType issueType;

    @NotBlank(message = "Description is required")
    @Size(max = 2000, message = "Description must not exceed 2000 characters")
    private String description;
}
