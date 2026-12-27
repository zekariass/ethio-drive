package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminPaymentListResponse;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminPaymentVerificationService {

    private final PaymentRepository paymentRepository;
    private final com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository paymentVerificationRepository;
    private final UserRepository userRepository;
    private final PaymentFinalizationService paymentFinalizationService;
    private final ReceiptGuard receiptGuard;

    @Transactional(readOnly = true)
    public Page<AdminPaymentListResponse> listPaymentsForReview(
            String status, UUID userId, Long paymentMethodId, Pageable pageable) {

        // Comma-separated statuses; default = everything an admin can approve or reject.
        List<String> statuses = status == null || status.isBlank()
                ? REVIEWABLE
                : Arrays.stream(status.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();

        Page<Payment> payments = paymentRepository.findForAdminReview(statuses, userId, paymentMethodId, pageable);

        return payments.map(this::toAdminPaymentListResponse);
    }

    /** verification_pending (manual review) and review_required (flagged by an automatic check). */
    static final List<String> REVIEWABLE = List.of("verification_pending", "review_required");

    public AdminPaymentListResponse approvePayment(UUID adminUserId, Long paymentId, String reviewNote) {
        return approvePayment(adminUserId, paymentId, reviewNote, null);
    }

    /**
     * Approves a payment waiting for review or flagged by an automatic check, and grants the package.
     * {@code receivedAmountMinor}: what was actually received when it differs from the price; it is what
     * revenue reports count. A different amount needs a review note.
     */
    @Transactional
    public AdminPaymentListResponse approvePayment(UUID adminUserId, Long paymentId, String reviewNote,
                                                   Long receivedAmountMinor) {
        Payment payment = paymentRepository.lockById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", paymentId.toString()));

        if (!REVIEWABLE.contains(payment.getStatus())) {
            throw new BadRequestException("Only a payment that needs review or is flagged can be approved (current: " +
                    payment.getStatus() + ")");
        }
        if (CurrentUser.isCoOwner()) {
            checkCoOwnerMayReview(adminUserId, payment);
            checkCoOwnerMayApprove(payment, receivedAmountMinor);
        }
        if (receivedAmountMinor != null && receivedAmountMinor <= 0) {
            throw new BadRequestException("receivedAmountMinor must be positive");
        }
        boolean differentAmount = receivedAmountMinor != null && !receivedAmountMinor.equals(payment.getAmountMinor());
        if (differentAmount && (reviewNote == null || reviewNote.isBlank())) {
            throw new BadRequestException("Add a review note explaining the different amount");
        }

        // One receipt gives access once: refuse when another payment already used or holds this receipt,
        // and record it on this payment so it cannot be used again.
        String receipt = receiptGuard.receiptOf(payment);
        Long methodId = ReceiptGuard.methodId(payment);
        if (receipt != null && methodId != null && !receipt.equals(payment.getProviderTransactionId())) {
            Optional<Payment> other = receiptGuard.lockAndFindOther(methodId, receipt, payment.getId());
            if (other.isPresent()) {
                Payment o = other.get();
                if ("failed".equals(o.getStatus()) || "expired".equals(o.getStatus())) {
                    o.setProviderTransactionId(null);
                    paymentRepository.saveAndFlush(o);
                } else if ("succeeded".equals(o.getStatus())) {
                    throw new ConflictException("Receipt " + receipt + " already gave access through payment "
                            + o.getPaymentReference() + ". Reject this payment instead.");
                } else if ("refunded".equals(o.getStatus())) {
                    throw new ConflictException("Receipt " + receipt + " belongs to payment " + o.getPaymentReference()
                            + ", which was refunded. Reject this payment instead.");
                } else {
                    throw new ConflictException("Payment " + o.getPaymentReference() + " (" + o.getStatus()
                            + ") also uses receipt " + receipt + ". Approve or reject that one first.");
                }
            }
            payment.setProviderTransactionId(receipt);
        }

        payment.setReceivedAmountMinor(differentAmount ? receivedAmountMinor : null);
        payment.setStatus("succeeded");
        payment.setVerificationMode("admin_review");
        payment.setReviewedBy(adminUserId);
        payment.setReviewedAt(Instant.now());
        payment.setReviewNote(reviewNote);
        payment = paymentRepository.save(payment);

        // Finalize: create entitlement
        paymentFinalizationService.finalizePayment(
                payment, payment.getJurisdiction(), payment.getSubscriptionPackage());

        log.info("Admin {} approved payment {}", adminUserId, paymentId);

        return toAdminPaymentListResponse(payment);
    }

    @Transactional
    public AdminPaymentListResponse rejectPayment(UUID adminUserId, Long paymentId, String reviewNote) {
        Payment payment = paymentRepository.lockById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", paymentId.toString()));

        if (!REVIEWABLE.contains(payment.getStatus())) {
            throw new BadRequestException("Only a payment that needs review or is flagged can be rejected (current: " +
                    payment.getStatus() + ")");
        }
        if (CurrentUser.isCoOwner()) {
            checkCoOwnerMayReview(adminUserId, payment);
        }

        payment.setStatus("failed");
        // A rejected transfer gives its receipt back, so the person who really paid can still use it.
        if ("MANUAL_TRANSFER".equals(payment.getPaymentChannel())) {
            payment.setProviderTransactionId(null);
        }
        payment.setVerificationMode("admin_review");
        payment.setReviewedBy(adminUserId);
        payment.setReviewedAt(Instant.now());
        payment.setReviewNote(reviewNote);
        payment.setFailedAt(Instant.now());
        payment = paymentRepository.save(payment);

        log.info("Admin {} rejected payment {}", adminUserId, paymentId);

        return toAdminPaymentListResponse(payment);
    }

    /** Automatic check results that say the money did not reach us as it should: only an admin may still approve. */
    private static final Set<String> ADMIN_ONLY_FLAGS =
            Set.of("wrong_receiver_account", "wrong_currency", "transaction_not_completed");

    private static void checkCoOwnerMayReview(UUID reviewerId, Payment payment) {
        if (reviewerId.equals(payment.getUserId())) {
            throw new ForbiddenException("You cannot review your own payment. Ask an admin.");
        }
    }

    /** A co-owner only confirms money that was paid in full: no other amount, nothing short, nothing paid elsewhere. */
    private void checkCoOwnerMayApprove(Payment payment, Long receivedAmountMinor) {
        if (receivedAmountMinor != null && !receivedAmountMinor.equals(payment.getAmountMinor())) {
            throw new ForbiddenException("Only an admin can accept a different amount.");
        }
        String flag = payment.getVerificationFailureCode();
        if (flag != null && ADMIN_ONLY_FLAGS.contains(flag)) {
            throw new ForbiddenException("The automatic check found this was not paid to us correctly (" + flag
                    + "). Reject it, or ask an admin.");
        }
        Long reported = reportedAmountMinor(payment);
        boolean tooLittle = reported != null ? reported < payment.getAmountMinor() : "amount_mismatch".equals(flag);
        if (tooLittle) {
            throw new ForbiddenException("Less than the price was paid. Reject it, or ask an admin.");
        }
    }

    /** What the gateway or the receipt says was paid, or null when neither says. */
    private Long reportedAmountMinor(Payment payment) {
        java.util.Map<String, Object> details = payment.getVerificationFailureDetails();
        if (details != null && details.get("reportedMinor") instanceof Number n) {
            return n.longValue();
        }
        return paymentVerificationRepository.findByPaymentIdOrderByCreatedAtDesc(payment.getId()).stream()
                .filter(v -> Boolean.TRUE.equals(v.getProviderVerified()) && v.getVerifiedAmountMinor() != null)
                .map(v -> v.getVerifiedAmountMinor())
                .findFirst()
                .orElse(null);
    }

    /** Who paid, who received, how much and when, as the verifier read them from the receipt. */
    private void addReceipt(AdminPaymentListResponse.AdminPaymentListResponseBuilder builder, Long paymentId) {
        paymentVerificationRepository.findByPaymentIdOrderByCreatedAtDesc(paymentId).stream()
                .filter(v -> Boolean.TRUE.equals(v.getProviderVerified()) && v.getLatestResultPayload() != null)
                .findFirst()
                .ifPresent(v -> {
                    java.util.Map<String, Object> raw = v.getLatestResultPayload();
                    java.util.Map<?, ?> data = raw.get("data") instanceof java.util.Map<?, ?> d ? d : raw;
                    builder.receiptPayerName(firstText(data, "payerName", "payer", "customerName", "senderName"))
                            .receiptReceiverName(firstText(data, "creditedPartyName", "receiver", "receiverName"))
                            .receiptAmountMinor(v.getVerifiedAmountMinor())
                            .receiptPaidAt(v.getProviderTransactionAt());
                });
    }

    private static String firstText(java.util.Map<?, ?> data, String... names) {
        for (String n : names) {
            Object v = data.get(n);
            if (v != null && !v.toString().isBlank()) return v.toString().trim();
        }
        return null;
    }

    /** Also used by {@link PaymentRefundService}. */
    public AdminPaymentListResponse toAdminPaymentListResponse(Payment payment) {
        AdminPaymentListResponse.AdminPaymentListResponseBuilder builder = AdminPaymentListResponse.builder()
                .id(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .status(payment.getStatus())
                .paymentChannel(payment.getPaymentChannel())
                .amountMinor(payment.getAmountMinor())
                .receivedAmountMinor(payment.getReceivedAmountMinor())
                .referralCode(payment.getReferralCode())
                .listAmountMinor(payment.getListAmountMinor())
                .referralDiscountMinor(payment.getReferralDiscountMinor())
                .verificationFailureCode(payment.getVerificationFailureCode())
                .verificationFailureDetails(payment.getVerificationFailureDetails())
                .currency(payment.getCurrency())
                .userId(payment.getUserId())
                .jurisdictionId(payment.getJurisdiction() != null ? payment.getJurisdiction().getId() : null)
                .jurisdictionCode(payment.getJurisdiction() != null ? payment.getJurisdiction().getCode() : null)
                .subscriptionPackageId(payment.getSubscriptionPackage() != null
                        ? payment.getSubscriptionPackage().getId() : null)
                .subscriptionPackageCode(payment.getSubscriptionPackage() != null
                        ? payment.getSubscriptionPackage().getCode() : null)
                .subscriptionPeriodSnapshot(payment.getSubscriptionPeriodSnapshot())
                .durationMonthsSnapshot(payment.getDurationMonthsSnapshot())
                .durationDaysSnapshot(payment.getDurationDaysSnapshot())
                .verificationMode(payment.getVerificationMode())
                .providerTransactionId(payment.getProviderTransactionId())
                .gatewayReference(payment.getGatewayReference())
                .reviewedBy(payment.getReviewedBy())
                .reviewedAt(payment.getReviewedAt())
                .reviewNote(payment.getReviewNote())
                .paymentExpiresAt(payment.getPaymentExpiresAt())
                .paidAt(payment.getPaidAt())
                .refundedAt(payment.getRefundedAt())
                .refundedBy(payment.getRefundedBy())
                .refundReason(payment.getRefundReason())
                .refundReference(payment.getRefundReference())
                .createdAt(payment.getCreatedAt())
                .updatedAt(payment.getUpdatedAt());

        if (payment.getPaymentMethodRef() != null) {
            builder.paymentMethodCode(payment.getPaymentMethodRef().getCode())
                    .paymentMethodDisplayName(payment.getPaymentMethodRef().getDisplayName());
        }

        java.util.Map<String, Object> typed = payment.getVerificationSubmissionSnapshot();
        if (typed != null) {
            if (typed.get("reference") != null) builder.submittedReference(typed.get("reference").toString());
            if (typed.get("additional_fields") instanceof java.util.Map<?, ?> fields) {
                java.util.Map<String, Object> copy = new java.util.LinkedHashMap<>();
                fields.forEach((k, v) -> copy.put(String.valueOf(k), v));
                builder.submittedFields(copy);
            }
        }
        builder.reviewRequestedAt(payment.getReviewRequestedAt()).reviewRequestNote(payment.getReviewRequestNote());
        if (REVIEWABLE.contains(payment.getStatus())) addReceipt(builder, payment.getId());

        // Fetch user email
        if (payment.getUserId() != null) {
            userRepository.findByIdAndDeletedAtIsNull(payment.getUserId())
                    .ifPresent(user -> builder.userEmail(user.getEmail()).userPhone(user.getPhoneNumber()));
        }

        return builder.build();
    }
}
