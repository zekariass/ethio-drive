package com.habeshadrive.theorytest.module.payment.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.Type;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "payments", indexes = {
    @Index(name = "idx_payments_user", columnList = "user_id"),
    @Index(name = "idx_payments_status", columnList = "status"),
    @Index(name = "idx_payments_entitlement", columnList = "entitlement_id"),
    @Index(name = "idx_payments_jurisdiction", columnList = "jurisdiction_id"),
    @Index(name = "idx_payments_user_idempotency", columnList = "user_id,idempotency_key"),
    @Index(name = "idx_payments_user_status", columnList = "user_id,status"),
    @Index(name = "idx_payments_subscription_package", columnList = "subscription_package_id"),
    @Index(name = "idx_payments_payment_method", columnList = "payment_method_id"),
    @Index(name = "idx_payments_provider_txn", columnList = "provider_transaction_id"),
    @Index(name = "idx_payments_gateway_ref", columnList = "gateway_reference"),
    @Index(name = "idx_payments_reviewed_by", columnList = "reviewed_by")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "entitlement_id")
    private Entitlement entitlement;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id")
    private Jurisdiction jurisdiction;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subscription_package_id")
    private SubscriptionPackage subscriptionPackage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_method_id")
    private PaymentMethod paymentMethodRef;

    @Column(name = "payment_reference", nullable = false, unique = true, length = 50)
    private String paymentReference;

    @Column(name = "idempotency_key", length = 100)
    private String idempotencyKey;

    @Column(name = "payment_channel", nullable = false, length = 30)
    private String paymentChannel;

    @Column(name = "amount_minor", nullable = false)
    private Long amountMinor;

    /** Set when an admin approves a payment whose received amount differs from the price; null = amountMinor. */
    @Column(name = "received_amount_minor")
    private Long receivedAmountMinor;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "pending";

    @Column(name = "verification_mode", length = 30)
    private String verificationMode;

    @Column(name = "subscription_period_snapshot", nullable = false, length = 20)
    private String subscriptionPeriodSnapshot;

    @Column(name = "duration_months_snapshot")
    private Short durationMonthsSnapshot;

    /** The package's length in days, for an N_DAY package (V11). */
    @Column(name = "duration_days_snapshot")
    private Short durationDaysSnapshot;

    @Type(JsonBinaryType.class)
    @Column(name = "payment_instruction_snapshot", columnDefinition = "jsonb")
    private Map<String, Object> paymentInstructionSnapshot;

    @Type(JsonBinaryType.class)
    @Column(name = "verification_context_snapshot", columnDefinition = "jsonb")
    private Map<String, Object> verificationContextSnapshot;

    @Type(JsonBinaryType.class)
    @Column(name = "verification_submission_snapshot", columnDefinition = "jsonb")
    private Map<String, Object> verificationSubmissionSnapshot;

    @Column(name = "gateway_reference", length = 255)
    private String gatewayReference;

    @Column(name = "provider_transaction_id", length = 255)
    private String providerTransactionId;

    @Column(name = "payment_expires_at")
    private Instant paymentExpiresAt;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "failed_at")
    private Instant failedAt;

    @Column(name = "refunded_at")
    private Instant refundedAt;

    @Column(name = "refunded_by")
    private UUID refundedBy;

    @Column(name = "refund_reason", columnDefinition = "TEXT")
    private String refundReason;

    @Column(name = "refund_reference", length = 100)
    private String refundReference;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;

    /** When the learner asked for a manual check of a refused transfer, and what they wrote. */
    @Column(name = "review_requested_at")
    private Instant reviewRequestedAt;

    @Column(name = "review_request_note", length = 500)
    private String reviewRequestNote;

    @Column(name = "verification_failure_code", length = 80)
    private String verificationFailureCode;

    @Type(JsonBinaryType.class)
    @Column(name = "verification_failure_details", columnDefinition = "jsonb")
    private Map<String, Object> verificationFailureDetails;

    @Column(name = "verification_completed_at")
    private Instant verificationCompletedAt;

    @Column(name = "expired_at")
    private Instant expiredAt;

    /** ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR | CHAPA (V4); NULL for manual transfers. */
    @Column(name = "checkout_method", length = 30)
    private String checkoutMethod;

    /** The approved referral partner whose code the learner used (V13); null without a code. */
    @Column(name = "referral_partner_id")
    private Long referralPartnerId;

    @Column(name = "referral_code", length = 20)
    private String referralCode;

    /** The price before the referral discount (V13). */
    @Column(name = "list_amount_minor")
    private Long listAmountMinor;

    @Column(name = "referral_discount_minor")
    private Long referralDiscountMinor;

    /** The partner's commission rate when the payment started (V13). */
    @Column(name = "referral_commission_percent", precision = 5, scale = 2)
    private java.math.BigDecimal referralCommissionPercent;

    /** Last time the gateway was asked for this payment's status (V4). */
    @Column(name = "last_gateway_check_at")
    private Instant lastGatewayCheckAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
