package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.admin.dto.request.ReplyReportIssueRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateReportIssueStatusRequest;
import com.habeshadrive.theorytest.module.admin.service.AdminReportIssueService;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import com.habeshadrive.theorytest.module.support.dto.response.ReportIssueResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/report-issues")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Report Issues", description = "Administrative report issue management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminReportIssueController {

    private final AdminReportIssueService adminReportIssueService;
    private final SecurityUtils securityUtils;

    @GetMapping("/{id}")
    @Operation(summary = "Get report by ID", description = "Get detailed information about a specific issue report")
    public ResponseEntity<ApiResponse<ReportIssueResponse>> getReportById(
            @Parameter(description = "Report ID") @PathVariable Long id) {
        ReportIssueResponse response = adminReportIssueService.getReportById(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get all reports", description = "Get all issue reports with pagination")
    public ResponseEntity<ApiResponse<PageResponse<ReportIssueResponse>>> getAllReports(
            @Parameter(description = "Filter by status") @RequestParam(required = false) ReportIssueStatus status,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        PageResponse<ReportIssueResponse> response = status != null
                ? adminReportIssueService.getReportsByStatus(status, page, size)
                : adminReportIssueService.getAllReports(page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/reply")
    @Operation(summary = "Reply to report", description = "Reply to an issue report and update status")
    public ResponseEntity<ApiResponse<ReportIssueResponse>> replyToReport(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Report ID") @PathVariable Long id,
            @Valid @RequestBody ReplyReportIssueRequest request) {
        UUID adminId = securityUtils.getUserIdFromUserDetails(userDetails);
        ReportIssueResponse response = adminReportIssueService.replyToReport(adminId, id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update report status", description = "Update the status of an issue report")
    public ResponseEntity<ApiResponse<ReportIssueResponse>> updateStatus(
            @Parameter(description = "Report ID") @PathVariable Long id,
            @Valid @RequestBody UpdateReportIssueStatusRequest request) {
        ReportIssueResponse response = adminReportIssueService.updateStatus(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
