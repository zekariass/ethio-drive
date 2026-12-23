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
public class CreatePaymentRequest {

    @NotNull(message = "Subscription package ID is required")
    private Long subscriptionPackageId;

    /** ARIFPAY_CHECKOUT (default) | ARIFPAY_TELEBIRR (USSD push, needs phone). */
    private String method;

    /** Payer phone (09…, 07…, +2519…); required for ARIFPAY_TELEBIRR, optional for checkout. */
    private String phone;

    private String idempotencyKey;

    /** Optional referral code (CONTRACT §8, referrals). */
    private String referralCode;

    private String successUrl;
    private String cancelUrl;

    private String callbackUrl;
}
