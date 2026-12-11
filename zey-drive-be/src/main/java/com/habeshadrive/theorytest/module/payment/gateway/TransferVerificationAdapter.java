package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

public interface TransferVerificationAdapter {

    /**
     * Verify a manual transfer submission against the expected settlement context.
     *
     * @param request the verification request containing user-submitted data and expected context
     * @return the verification result
     */
    VerificationResult verifyTransfer(VerificationRequest request);

    /**
     * Get the verifier provider code (e.g., "VERIFY_ET", "VERIFY_LEUL_ET").
     */
    String getProviderCode();

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    class VerificationRequest {
        private String paymentReference;
        private Long amountMinor;
        private String currency;
        private String referenceNumber;
        private Map<String, Object> expectedSettlementContext;
        private Map<String, Object> additionalData;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    class VerificationResult {
        private String status; // succeeded | failed | pending
        private String providerTransactionId;
        private String message;
        private Instant transferDate; // when the actual transfer occurred (from verifier response)
        private Map<String, Object> rawResponse;
    }
}
