package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

public interface OnlinePaymentGatewayAdapter {

    /**
     * Initialize a hosted checkout session with the gateway.
     *
     * @param request the initialization request
     * @return the gateway response containing checkout URL and reference
     */
    GatewayInitResponse initializeCheckout(GatewayInitRequest request);

    /**
     * Verify the gateway signature for an incoming webhook/callback.
     *
     * @param payload the raw payload
     * @param signature the signature header value
     * @return true if the signature is valid
     */
    boolean verifySignature(String payload, String signature);

    /**
     * Verify the status of a payment by querying the gateway.
     *
     * @param gatewayReference the gateway checkout/session reference
     * @return the verified status from the gateway
     */
    GatewayPaymentStatus verifyPaymentStatus(String gatewayReference);

    /**
     * Get the provider code for this adapter (e.g., "CHAPA").
     */
    String getProviderCode();

    /** True when the keys this gateway needs are set. An unconfigured gateway is never offered to learners. */
    boolean isConfigured();

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    class GatewayInitRequest {
        private String paymentReference;
        private Long amountMinor;
        private String currency;
        private String userEmail;
        private String userFullName;
        private String successUrl;
        private String cancelUrl;
        private String callbackUrl;
        private String packageName;
        /** Optional: gateway error/failure return URL (ArifPay errorUrl). */
        private String errorUrl;
        /** Optional: payer phone, canonical 2519XXXXXXXX (ArifPay phone / Telebirr USSD target). */
        private String phone;
        /** Optional: when the hosted session should expire. */
        private java.time.Instant expiresAt;
        /** Optional: item description. */
        private String packageDescription;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    class GatewayInitResponse {
        private String checkoutUrl;
        private String gatewayReference;
        private String status;
        private String message;
        private Map<String, Object> rawResponse;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    class GatewayPaymentStatus {
        private String status; // succeeded | failed | expired | pending
        private String providerTransactionId;
        private Map<String, Object> rawResponse;
        /** The gateway's own status string, for logs and audit (e.g. "SUCCESS"). */
        private String rawStatus;
        /** Amount the gateway reports, in santim, when it reports one. */
        private Long amountMinor;
    }
}
