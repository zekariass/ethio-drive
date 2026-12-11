package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateContactThreadStatusRequest;
import com.habeshadrive.theorytest.module.admin.service.AdminContactThreadService;
import com.habeshadrive.theorytest.module.support.domain.ContactMessageStatus;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ContactThreadResponse;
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
@RequestMapping("/api/v1/admin/contact")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Contact", description = "Administrative contact message management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminContactThreadController {

    private final AdminContactThreadService adminContactThreadService;
    private final SecurityUtils securityUtils;

    @GetMapping("/{id}")
    @Operation(summary = "Get thread by ID", description = "Get detailed information about a specific contact thread")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> getThreadById(
            @Parameter(description = "Thread ID") @PathVariable Long id) {
        ContactThreadResponse response = adminContactThreadService.getThreadById(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get all threads", description = "Get all contact threads with pagination")
    public ResponseEntity<ApiResponse<PageResponse<ContactThreadResponse>>> getAllThreads(
            @Parameter(description = "Filter by status") @RequestParam(required = false) ContactMessageStatus status,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        PageResponse<ContactThreadResponse> response = status != null
                ? adminContactThreadService.getThreadsByStatus(status, page, size)
                : adminContactThreadService.getAllThreads(page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/reply")
    @Operation(summary = "Reply to thread", description = "Reply to a contact thread and update status to REPLIED")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> replyToThread(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Thread ID") @PathVariable Long id,
            @Valid @RequestBody ReplyContactThreadRequest request) {
        UUID adminId = securityUtils.getUserIdFromUserDetails(userDetails);
        ContactThreadResponse response = adminContactThreadService.replyToThread(adminId, id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update thread status", description = "Update the status of a contact thread")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> updateStatus(
            @Parameter(description = "Thread ID") @PathVariable Long id,
            @Valid @RequestBody UpdateContactThreadStatusRequest request) {
        ContactThreadResponse response = adminContactThreadService.updateStatus(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
