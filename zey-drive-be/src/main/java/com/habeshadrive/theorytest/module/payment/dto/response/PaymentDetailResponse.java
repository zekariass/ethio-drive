package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentDetailResponse {
    private Long id;
    private String paymentReference;
    private String status;
    private String paymentChannel;
    private String paymentMethodCode;
    private String paymentMethodDisplayName;
    private Long amountMinor;
    /** The referral code used, the price before its discount and the discount (null when none). */
    private String referralCode;
    private Long listAmountMinor;
    private Long referralDiscountMinor;
    private String currency;
    private String subscriptionPeriodSnapshot;
    private Short durationMonthsSnapshot;
    private Short durationDaysSnapshot;
    private String paymentInstructions;
    private String checkoutUrl;
    /** ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR | CHAPA; null for manual transfers. */
    private String method;
    private String failureReason;
    /** True when the learner may ask for a manual check (POST /payments/{reference}/review-request). */
    private Boolean canRequestReview;
    private String gatewayReference;
    private String providerTransactionId;
    private String verificationMode;
    private Instant paymentExpiresAt;
    private Instant paidAt;
    private Instant failedAt;
    private Instant refundedAt;
    private Instant createdAt;
    private Instant updatedAt;
    private List<Map<String, Object>> verificationParams;
    private Long entitlementId;
    private String entitlementStatus;
    private Instant entitlementStartsAt;
    private Instant entitlementExpiresAt;
}
