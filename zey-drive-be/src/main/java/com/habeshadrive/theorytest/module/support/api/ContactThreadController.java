package com.habeshadrive.theorytest.module.support.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.support.domain.ContactMessageStatus;
import com.habeshadrive.theorytest.module.support.dto.request.CreateContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ContactThreadResponse;
import com.habeshadrive.theorytest.module.support.service.ContactThreadService;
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
@RequestMapping("/api/v1/contact")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Contact", description = "User contact message endpoints")
public class ContactThreadController {

    private final ContactThreadService contactThreadService;
    private final SecurityUtils securityUtils;

    @PostMapping
    @Operation(summary = "Create contact thread", description = "Create a new contact message thread")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> createThread(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreateContactThreadRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        ContactThreadResponse response = contactThreadService.createThread(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get thread by ID", description = "Get a specific contact thread with all messages")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> getThreadById(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Thread ID") @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        ContactThreadResponse response = contactThreadService.getThreadById(userId, id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get all threads", description = "Get all contact threads for the current user with pagination and optional status filter")
    public ResponseEntity<ApiResponse<PageResponse<ContactThreadResponse>>> getAllThreads(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Filter by status") @RequestParam(required = false) ContactMessageStatus status,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        PageResponse<ContactThreadResponse> response = status != null
                ? contactThreadService.getThreadsByStatus(userId, status, page, size)
                : contactThreadService.getAllThreads(userId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{id}/reply")
    @Operation(summary = "Reply to thread", description = "Reply to an existing contact thread")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> replyToThread(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Thread ID") @PathVariable Long id,
            @Valid @RequestBody ReplyContactThreadRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        ContactThreadResponse response = contactThreadService.replyToThread(userId, id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
