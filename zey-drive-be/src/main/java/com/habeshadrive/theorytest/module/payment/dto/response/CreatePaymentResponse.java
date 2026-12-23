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
public class CreatePaymentResponse {
    private Long paymentId;
    private String paymentReference;
    private String status;
    private String paymentChannel;
    private String paymentMethodCode;
    private Long amountMinor;
    private String currency;
    private String subscriptionPeriodSnapshot;
    private Short durationMonthsSnapshot;
    private Short durationDaysSnapshot;
    private String paymentInstructions;
    private String checkoutUrl;
    /** ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR | CHAPA */
    private String method;
    /** User-facing hint, e.g. "Approve the payment in the Telebirr prompt on your phone". */
    private String message;
    private String gatewayReference;
    private Instant paymentExpiresAt;
    private List<Map<String, Object>> verificationParams;
}
