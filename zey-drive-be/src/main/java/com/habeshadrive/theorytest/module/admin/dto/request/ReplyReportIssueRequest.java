package com.habeshadrive.theorytest.module.admin.dto.request;

import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReplyReportIssueRequest {

    @NotBlank(message = "Admin response is required")
    private String adminResponse;

    @NotNull(message = "Status is required")
    private ReportIssueStatus status;
}
