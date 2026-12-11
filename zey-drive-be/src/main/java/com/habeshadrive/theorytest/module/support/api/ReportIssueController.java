package com.habeshadrive.theorytest.module.support.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import com.habeshadrive.theorytest.module.support.dto.request.CreateReportIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ReportIssueResponse;
import com.habeshadrive.theorytest.module.support.service.ReportIssueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/report-issues")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Report Issues", description = "User report issue endpoints")
public class ReportIssueController {

    private final ReportIssueService reportIssueService;
    private final SecurityUtils securityUtils;

    @PostMapping
    @Operation(summary = "Report an issue", description = "Create a new issue report for a question")
    public ResponseEntity<ApiResponse<ReportIssueResponse>> createReport(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreateReportIssueRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        ReportIssueResponse response = reportIssueService.createReport(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get report by ID", description = "Get a specific issue report")
    public ResponseEntity<ApiResponse<ReportIssueResponse>> getReportById(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Report ID") @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        ReportIssueResponse response = reportIssueService.getReportById(userId, id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get all reports", description = "Get all issue reports for the current user with pagination")
    public ResponseEntity<ApiResponse<PageResponse<ReportIssueResponse>>> getAllReports(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Filter by status") @RequestParam(required = false) ReportIssueStatus status,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        PageResponse<ReportIssueResponse> response = status != null 
                ? reportIssueService.getReportsByStatus(userId, status, page, size)
                : reportIssueService.getAllReports(userId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
