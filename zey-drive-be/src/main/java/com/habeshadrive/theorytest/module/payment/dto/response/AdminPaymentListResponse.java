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
    private String verificationMode;
    private String providerTransactionId;
    private String gatewayReference;
    private UUID reviewedBy;
    private Instant reviewedAt;
    private String reviewNote;
    private Instant paymentExpiresAt;
    private Instant paidAt;
    private Instant createdAt;
    private Instant updatedAt;
}
