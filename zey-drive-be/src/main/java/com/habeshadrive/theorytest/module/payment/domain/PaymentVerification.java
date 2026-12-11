package com.habeshadrive.theorytest.module.payment.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "payment_verifications", indexes = {
    @Index(name = "idx_payment_verifications_payment", columnList = "payment_id"),
    @Index(name = "idx_payment_verifications_request_id", columnList = "verify_request_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_id", nullable = false)
    private Payment payment;

    @Column(name = "provider_code", nullable = false, length = 50)
    private String providerCode;

    @Column(name = "bank_code", nullable = false, length = 50)
    private String bankCode;

    @Column(name = "provider_idempotency_key", nullable = false, length = 160)
    private String providerIdempotencyKey;

    @Column(name = "verify_request_id")
    private UUID verifyRequestId;

    @Column(name = "client_submission_key", length = 160)
    private String clientSubmissionKey;

    @Type(JsonBinaryType.class)
    @Column(name = "request_payload", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> requestPayload;

    @Type(JsonBinaryType.class)
    @Column(name = "initial_response_payload", columnDefinition = "jsonb")
    private Map<String, Object> initialResponsePayload;

    @Type(JsonBinaryType.class)
    @Column(name = "latest_result_payload", columnDefinition = "jsonb")
    private Map<String, Object> latestResultPayload;

    @Column(name = "provider_processing_status", nullable = false, length = 30)
    @Builder.Default
    private String providerProcessingStatus = "created";

    @Column(name = "provider_status", length = 30)
    private String providerStatus;

    @Column(name = "provider_verified")
    private Boolean providerVerified;

    @Column(name = "canonical_transaction_id", length = 255)
    private String canonicalTransactionId;

    @Column(name = "verified_amount_minor")
    private Long verifiedAmountMinor;

    @Column(name = "verified_currency", length = 3)
    private String verifiedCurrency;

    @Column(name = "provider_transaction_at")
    private Instant providerTransactionAt;

    @Column(name = "settlement_matched")
    private Boolean settlementMatched;

    @Column(name = "settlement_ambiguous")
    private Boolean settlementAmbiguous;

    @Column(name = "settlement_match_confidence", length = 30)
    private String settlementMatchConfidence;

    @Column(name = "settlement_match_reason", length = 100)
    private String settlementMatchReason;

    @Column(name = "terminal_outcome", length = 40)
    private String terminalOutcome;

    @Column(name = "terminal_applied_at")
    private Instant terminalAppliedAt;

    @Column(name = "error_code", length = 80)
    private String errorCode;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    public boolean isTerminalApplied() {
        return terminalAppliedAt != null;
    }

    public boolean isActive() {
        return providerProcessingStatus != null
            && (providerProcessingStatus.equals("created")
                || providerProcessingStatus.equals("submitted")
                || providerProcessingStatus.equals("queued")
                || providerProcessingStatus.equals("running"));
    }
}
