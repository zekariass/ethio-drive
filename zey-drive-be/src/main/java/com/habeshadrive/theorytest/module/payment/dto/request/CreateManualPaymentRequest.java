package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateManualPaymentRequest {

    @NotNull(message = "Subscription package ID is required")
    private Long subscriptionPackageId;

    @NotNull(message = "Payment method ID is required")
    private Long paymentMethodId;

    private String idempotencyKey;

    /** Optional referral code (CONTRACT §8, referrals). */
    private String referralCode;
}
