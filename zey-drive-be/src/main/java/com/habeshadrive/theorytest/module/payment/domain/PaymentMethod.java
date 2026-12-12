package com.habeshadrive.theorytest.module.payment.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.Type;

import java.time.Instant;

@Entity
@Table(name = "payment_methods",
    uniqueConstraints = {
        @UniqueConstraint(name = "uq_payment_methods_jurisdiction_code",
            columnNames = {"jurisdiction_id", "code"})
    },
    indexes = {
        @Index(name = "idx_payment_methods_jurisdiction", columnList = "jurisdiction_id"),
        @Index(name = "idx_payment_methods_channel_active", columnList = "payment_channel,is_active"),
        @Index(name = "idx_payment_methods_display_order", columnList = "display_order")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentMethod {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "jurisdiction_id", nullable = false)
    private Long jurisdictionId;

    @Column(nullable = false, length = 50)
    private String code;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(name = "payment_channel", nullable = false, length = 30)
    private String paymentChannel;

    @Column(name = "provider_code", length = 50)
    private String providerCode;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private Integer displayOrder = 0;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "payment_instructions", columnDefinition = "TEXT")
    private String paymentInstructions;

    /** Fields the learner fills in to verify a transfer: [{name, label, type, required, example, min_length, max_length}]. */
    @Type(JsonBinaryType.class)
    @Column(name = "verification_params", columnDefinition = "jsonb")
    private java.util.List<java.util.Map<String, Object>> verificationParams;

    /** Veritas check for a manual method: TELEBIRR | CBE | CBE_BIRR | MPESA | DASHEN | ABYSSINIA. */
    @Column(name = "verification_rail", length = 30)
    private String verificationRail;

    @Type(JsonBinaryType.class)
    @Column(name = "expected_settlement_context", columnDefinition = "jsonb")
    private java.util.Map<String, Object> expectedSettlementContext;

    @Column(name = "supports_online_verification", nullable = false)
    @Builder.Default
    private Boolean supportsOnlineVerification = false;

    @Column(name = "supports_manual_review", nullable = false)
    @Builder.Default
    private Boolean supportsManualReview = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
