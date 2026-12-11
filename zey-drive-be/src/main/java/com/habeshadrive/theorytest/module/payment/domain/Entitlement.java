package com.habeshadrive.theorytest.module.payment.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "entitlements", 
    indexes = {
        @Index(name = "idx_entitlements_user", columnList = "user_id"),
        @Index(name = "idx_entitlements_jurisdiction", columnList = "jurisdiction_id"),
        @Index(name = "idx_entitlements_status", columnList = "status"),
        @Index(name = "idx_entitlements_expires_at", columnList = "expires_at"),
        @Index(name = "idx_entitlements_purchase_type", columnList = "purchase_type"),
        @Index(name = "idx_entitlements_provider", columnList = "provider")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Entitlement {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @Column(name = "purchase_type", nullable = false, length = 20)
    @Builder.Default
    private String purchaseType = "subscription"; // subscription | lifetime
    
    @Enumerated(EnumType.STRING)
    @Column(name = "provider", nullable = false, length = 20)
    @Builder.Default
    private PaymentProvider provider = PaymentProvider.CHAPA;
    
    @Column(precision = 10, scale = 2)
    private java.math.BigDecimal amount;
    
    @Column(length = 3)
    @Builder.Default
    private String currency = "ETB";
    
    @Column(name = "billing_period", length = 20)
    private String billingPeriod; // monthly | yearly | lifetime
    
    @Column(name = "local_price_code", length = 50)
    private String localPriceCode; // Reference to SubscriptionPackage.code

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subscription_package_id")
    private SubscriptionPackage subscriptionPackage;
    
    @Column(name = "current_period_start")
    private Instant currentPeriodStart;
    
    @Column(name = "current_period_end")
    private Instant currentPeriodEnd;
    
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "active"; // active | expired | canceled | past_due | unpaid
    
    @Column(name = "auto_renew")
    @Builder.Default
    private Boolean autoRenew = false;
    
    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;
    
    @Column(name = "expires_at")
    private Instant expiresAt; // NULL for active lifetime purchases
    
    @Column(name = "canceled_at")
    private Instant canceledAt;
    
    @Enumerated(EnumType.STRING)
    @Column(name = "sale_type_applied", nullable = false, length = 20)
    @Builder.Default
    private SaleType saleTypeApplied = SaleType.NONE;
    
    @Column(name = "sale_amount", precision = 10, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal saleAmount = BigDecimal.ZERO;
    
    
    @Column(name = "deleted_at")
    private Instant deletedAt;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
