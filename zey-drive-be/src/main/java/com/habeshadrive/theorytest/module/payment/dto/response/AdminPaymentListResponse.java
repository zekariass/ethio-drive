package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminPaymentListResponse {
    private Long id;
    private String paymentReference;
    private String status;
    private String paymentChannel;
    private String paymentMethodCode;
    private String paymentMethodDisplayName;
    private Long amountMinor;
    /** What was received when an admin approved a different amount; null = amountMinor. */
    private Long receivedAmountMinor;
    /** The referral code used, the price before its discount and the discount (null when none). */
    private String referralCode;
    private Long listAmountMinor;
    private Long referralDiscountMinor;
    /** Why the payment was flagged (review_required), e.g. amount_mismatch, duplicate_receipt_consumed. */
    private String verificationFailureCode;
    private java.util.Map<String, Object> verificationFailureDetails;
    /** What the learner typed: the receipt number, and the other fields (account digits, phone). */
    private String submittedReference;
    private java.util.Map<String, Object> submittedFields;
    /** The learner asked for this check themselves, and what they wrote. */
    private Instant reviewRequestedAt;
    private String reviewRequestNote;
    /** From the verifier's last answer, for payments that wait for a decision (null when it found no receipt). */
    private String receiptPayerName;
    private String receiptReceiverName;
    private Long receiptAmountMinor;
    private Instant receiptPaidAt;
    private String currency;
    private UUID userId;
    private String userEmail;
    private String userPhone;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private Long subscriptionPackageId;
    private String subscriptionPackageCode;
    private String subscriptionPeriodSnapshot;
    private Short durationMonthsSnapshot;
    private Short durationDaysSnapshot;
    private String verificationMode;
    private String providerTransactionId;
    private String gatewayReference;
    private UUID reviewedBy;
    private Instant reviewedAt;
    private String reviewNote;
    private Instant paymentExpiresAt;
    private Instant paidAt;
    private Instant refundedAt;
    private UUID refundedBy;
    private String refundReason;
    private String refundReference;
    private Instant createdAt;
    private Instant updatedAt;
}
