package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitVerificationRequest {

    @NotNull(message = "Subscription package ID is required")
    private Long subscriptionPackageId;

    @NotNull(message = "Payment method ID is required")
    private Long paymentMethodId;

    @NotBlank(message = "Reference number is required")
    private String referenceNumber;

    private Map<String, Object> verificationData;

    /** Optional referral code (CONTRACT §8, referrals). */
    private String referralCode;
}
