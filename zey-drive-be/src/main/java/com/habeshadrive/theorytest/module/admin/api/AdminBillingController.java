package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.payment.dto.request.AdminRefundPaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.AdminReviewPaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminPaymentListResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminRefundResponse;
import com.habeshadrive.theorytest.module.payment.service.AdminPaymentVerificationService;
import com.habeshadrive.theorytest.module.payment.service.PaymentRefundService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/billing")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Billing & Payment Verification", description = "Admin payment verification and management endpoints")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBillingController {

    private final AdminPaymentVerificationService adminPaymentVerificationService;
    private final PaymentRefundService paymentRefundService;
    private final SecurityUtils securityUtils;

    @GetMapping("/payments")
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
    @Operation(summary = "List payments for review",
               description = "List payments filtered by status (comma-separated allowed), user and payment method. "
                       + "Defaults to the reviewable statuses: verification_pending and review_required.")
    public ResponseEntity<ApiResponse<Page<AdminPaymentListResponse>>> listPaymentsForReview(
            @Parameter(description = "Status, or several separated by commas (default: verification_pending,review_required)")
            @RequestParam(required = false) String status,
            @Parameter(description = "Filter by user ID")
            @RequestParam(required = false) UUID userId,
            @Parameter(description = "Filter by payment method ID")
            @RequestParam(required = false) Long paymentMethodId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<AdminPaymentListResponse> payments = adminPaymentVerificationService
                .listPaymentsForReview(status, userId, paymentMethodId, pageable);
        return ResponseEntity.ok(ApiResponse.success(payments));
    }

    @PostMapping("/payments/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
    @Operation(summary = "Approve a payment that needs review or was flagged",
               description = "For verification_pending or review_required. Grants the package. Optional receivedAmountMinor "
                       + "records what was actually received when it differs from the price (needs a review note).")
    public ResponseEntity<ApiResponse<AdminPaymentListResponse>> approvePayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody(required = false) AdminReviewPaymentRequest request) {

        UUID adminUserId = securityUtils.getUserIdFromUserDetails(userDetails);
        String reviewNote = request != null ? request.getReviewNote() : null;
        Long received = request != null ? request.getReceivedAmountMinor() : null;
        AdminPaymentListResponse response = adminPaymentVerificationService
                .approvePayment(adminUserId, id, reviewNote, received);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/payments/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
    @Operation(summary = "Reject a payment that needs review or was flagged",
               description = "For verification_pending or review_required. Marks it failed; no access is granted.")
    public ResponseEntity<ApiResponse<AdminPaymentListResponse>> rejectPayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody(required = false) AdminReviewPaymentRequest request) {

        UUID adminUserId = securityUtils.getUserIdFromUserDetails(userDetails);
        String reviewNote = request != null ? request.getReviewNote() : null;
        AdminPaymentListResponse response = adminPaymentVerificationService
                .rejectPayment(adminUserId, id, reviewNote);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/payments/{id}/refund")
    @Operation(summary = "Record a refund of a succeeded payment",
               description = "The money is sent back by hand. Marks the payment refunded, takes back the access it paid for "
                       + "(only its own time when other payments extended the same access) and cancels an owed referral commission.")
    public ResponseEntity<ApiResponse<AdminRefundResponse>> refundPayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id,
            @Valid @RequestBody AdminRefundPaymentRequest request) {

        UUID adminUserId = securityUtils.getUserIdFromUserDetails(userDetails);
        AdminRefundResponse response = paymentRefundService
                .refund(adminUserId, id, request.getReason(), request.getRefundReference());
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
