package com.habeshadrive.theorytest.module.support.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.module.support.domain.ContactMessageStatus;
import com.habeshadrive.theorytest.module.support.dto.request.CreateGuestContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyGuestContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ContactThreadResponse;
import com.habeshadrive.theorytest.module.support.service.ContactThreadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/v1/guest/contact")
@RequiredArgsConstructor
@Tag(name = "Guest Contact", description = "Guest contact message endpoints (no authentication required)")
public class GuestContactController {

    private final ContactThreadService contactThreadService;

    @PostMapping
    @Operation(summary = "Create guest contact thread", description = "Create a new contact message thread as a guest")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> createGuestThread(
            @Valid @RequestBody CreateGuestContactThreadRequest request) {
        ContactThreadResponse response = contactThreadService.createGuestThread(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{reference}")
    @Operation(summary = "Get guest thread by reference", description = "Get a specific contact thread by reference number and guest email")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> getGuestThreadByReference(
            @Parameter(description = "Thread reference") @PathVariable String reference,
            @Parameter(description = "Guest email") @RequestParam String guestEmail) {
        ContactThreadResponse response = contactThreadService.getGuestThreadByReference(reference, guestEmail);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get all guest threads", description = "Get all contact threads for a guest email with pagination and optional status filter")
    public ResponseEntity<ApiResponse<PageResponse<ContactThreadResponse>>> getAllGuestThreads(
            @Parameter(description = "Guest email") @RequestParam String guestEmail,
            @Parameter(description = "Filter by status") @RequestParam(required = false) ContactMessageStatus status,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        PageResponse<ContactThreadResponse> response = status != null
                ? contactThreadService.getGuestThreadsByStatus(guestEmail, status, page, size)
                : contactThreadService.getAllGuestThreads(guestEmail, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/{reference}/reply")
    @Operation(summary = "Reply to guest thread", description = "Reply to an existing guest contact thread")
    public ResponseEntity<ApiResponse<ContactThreadResponse>> replyToGuestThread(
            @Parameter(description = "Thread reference") @PathVariable String reference,
            @Valid @RequestBody ReplyGuestContactThreadRequest request) {
        ContactThreadResponse response = contactThreadService.replyToGuestThread(reference, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
