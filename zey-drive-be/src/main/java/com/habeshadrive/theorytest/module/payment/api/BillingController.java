package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateManualPaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.CreatePaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.ReviewRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitManualVerificationRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitVerificationRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.CreatePaymentResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.ManualTransferOptionsResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentChannelResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentDetailResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentMethodResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.VerificationSubmissionResponse;
import com.habeshadrive.theorytest.module.payment.service.BillingService;
import io.swagger.v3.oas.annotations.Operation;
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

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/billing")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Billing", description = "Payment and billing endpoints")
public class BillingController {

    private final BillingService billingService;
    private final SecurityUtils securityUtils;

    @GetMapping("/channels")
    @Operation(summary = "Get available payment channels",
               description = "Returns available payment channels (ONLINE_PAYMENT, MANUAL_TRANSFER) for a jurisdiction")
    public ResponseEntity<ApiResponse<List<PaymentChannelResponse>>> getPaymentChannels(
            @RequestParam Long jurisdictionId) {
        List<PaymentChannelResponse> channels = billingService.getPaymentChannels(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(channels));
    }

    @GetMapping("/manual-transfer/options")
    @Operation(summary = "Get manual transfer options",
               description = "Returns available manual transfer payment methods and subscription packages for a jurisdiction")
    public ResponseEntity<ApiResponse<ManualTransferOptionsResponse>> getManualTransferOptions(
            @RequestParam Long jurisdictionId) {
        ManualTransferOptionsResponse options = billingService.getManualTransferOptions(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(options));
    }

    @GetMapping("/methods")
    @Operation(summary = "Get manual transfer payment methods",
               description = "Returns available MANUAL_TRANSFER payment methods for a jurisdiction")
    public ResponseEntity<ApiResponse<List<PaymentMethodResponse>>> getPaymentMethods(
            @RequestParam Long jurisdictionId) {
        List<PaymentMethodResponse> methods = billingService.getPaymentMethods(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(methods));
    }

    @PostMapping("/payments")
    @Operation(summary = "Create an online payment",
               description = "Body {subscriptionPackageId, method: ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR, phone?, idempotencyKey?} (or header Idempotency-Key). "
                       + "Returns {paymentReference, status, checkoutUrl?}; Telebirr pushes a USSD prompt instead of a URL.")
    public ResponseEntity<ApiResponse<CreatePaymentResponse>> createPayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyHeader,
            @Valid @RequestBody CreatePaymentRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        if ((request.getIdempotencyKey() == null || request.getIdempotencyKey().isBlank())
                && idempotencyHeader != null && !idempotencyHeader.isBlank()) {
            request.setIdempotencyKey(idempotencyHeader.trim());
        }
        CreatePaymentResponse response = billingService.createPayment(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PostMapping("/payments/manual")
    @Operation(summary = "Create a manual transfer payment",
               description = "Creates a payment record with a frozen expires_at. The user must then submit their receipt via POST /payments/{paymentReference}/verify.")
    public ResponseEntity<ApiResponse<VerificationSubmissionResponse>> createManualPayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreateManualPaymentRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        VerificationSubmissionResponse response = billingService.createManualPayment(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PostMapping("/payments/{paymentReference}/verify")
    @Operation(summary = "Submit receipt for a manual transfer payment",
               description = "Submit a reference/receipt number against an existing payment. Calls Verify.et and routes the terminal result through finalization. 200 = terminal decision made (check status field). 202 = queued at Verify.et, poll for updates.")
    public ResponseEntity<ApiResponse<VerificationSubmissionResponse>> submitPaymentVerification(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String paymentReference,
            @Valid @RequestBody SubmitManualVerificationRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        VerificationSubmissionResponse response = billingService.submitPaymentVerification(userId, paymentReference, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/payments/{paymentReference}/review-request")
    @Operation(summary = "Ask for a manual check of a refused transfer",
               description = "For the learner's own failed or expired transfer (canRequestReview = true). It goes to the admin review "
                       + "list with an optional note {note}. Asking again while it waits changes nothing.")
    public ResponseEntity<ApiResponse<VerificationSubmissionResponse>> requestReview(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String paymentReference,
            @Valid @RequestBody(required = false) ReviewRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        VerificationSubmissionResponse response = billingService.requestReview(
                userId, paymentReference, request != null ? request.getNote() : null);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/payments/verify")
    @Operation(summary = "Submit manual transfer verification (legacy combined endpoint)",
               description = "Creates a payment and immediately submits a Verify.et check in one call. Prefer the split POST /payments/manual + POST /payments/{ref}/verify flow.")
    public ResponseEntity<ApiResponse<VerificationSubmissionResponse>> submitVerification(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody SubmitVerificationRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        VerificationSubmissionResponse response = billingService.submitVerification(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/payments/{reference}")
    @Operation(summary = "Get payment status by reference (or numeric id)",
               description = "CONTRACT §8 poll target. Open ArifPay payments are re-checked with the gateway first.")
    public ResponseEntity<ApiResponse<PaymentDetailResponse>> getPaymentById(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String reference) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        PaymentDetailResponse response = billingService.getPaymentStatus(userId, reference);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/payments/reference/{reference}")
    @Operation(summary = "Get payment details by payment reference")
    public ResponseEntity<ApiResponse<PaymentDetailResponse>> getPaymentByReference(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String reference) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        // Alias of GET /payments/{reference} (used by the web); same gateway refresh for open ArifPay payments.
        PaymentDetailResponse response = billingService.getPaymentStatus(userId, reference);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/payments")
    @Operation(summary = "Get payment history",
               description = "Returns payment history for the authenticated user, optionally filtered by jurisdiction")
    public ResponseEntity<ApiResponse<List<PaymentDetailResponse>>> getPaymentHistory(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(required = false) Long jurisdictionId) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<PaymentDetailResponse> history = billingService.getPaymentHistory(userId, jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(history));
    }
}
