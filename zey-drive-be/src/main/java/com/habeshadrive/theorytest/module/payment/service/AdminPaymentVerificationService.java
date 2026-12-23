package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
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
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminPaymentVerificationService {

    private final PaymentRepository paymentRepository;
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

        // Fetch user email
        if (payment.getUserId() != null) {
            userRepository.findByIdAndDeletedAtIsNull(payment.getUserId())
                    .ifPresent(user -> builder.userEmail(user.getEmail()).userPhone(user.getPhoneNumber()));
        }

        return builder.build();
    }
}
