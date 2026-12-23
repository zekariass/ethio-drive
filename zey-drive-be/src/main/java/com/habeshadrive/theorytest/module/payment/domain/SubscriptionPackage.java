package com.habeshadrive.theorytest.module.payment.domain;

import com.habeshadrive.theorytest.common.i18n.Translatable;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Type;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.math.RoundingMode;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * A purchasable package (CONTRACT §8). Prices in santim (ETB). Name/description/features live in
 * {@link SubscriptionPackageTranslation}. Billing does not depend on language.
 */
@Entity
@Table(name = "subscription_packages",
        uniqueConstraints = @UniqueConstraint(name = "uq_subscription_packages_code", columnNames = "code"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SubscriptionPackage implements Translatable<SubscriptionPackageTranslation> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "jurisdiction_id", nullable = false)
    private Long jurisdictionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", insertable = false, updatable = false)
    private Jurisdiction jurisdiction;

    @Column(nullable = false, length = 50)
    private String code;

    /** Amount in santim. */
    @Column(name = "amount_minor", nullable = false)
    private Integer amountMinor;

    @Column(nullable = false, length = 3)
    @Builder.Default
    private String currency = "ETB";

    /** 1_MONTH, 6_MONTH, 1_YEAR, 7_DAY, LIFETIME ... */
    @Column(nullable = false, length = 20)
    private String period;

    @Column(name = "duration_months")
    private Short durationMonths;

    /** Set instead of durationMonths for an N_DAY package (V11). */
    @Column(name = "duration_days")
    private Short durationDays;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "sale_type", nullable = false, length = 20)
    @Builder.Default
    private SaleType saleType = SaleType.NONE;

    @Column(name = "sale_value", precision = 10, scale = 2)
    private BigDecimal saleValue;

    @Column(name = "sale_expire_at")
    private Instant saleExpireAt;

    /** Explicit sale price in santim (V4). Applies while {@link #saleExpireAt} is NULL or in the future. */
    @Column(name = "sale_price_minor")
    private Integer salePriceMinor;

    /** Licence category codes this package unlocks; NULL or empty = all (V4). */
    @Type(JsonBinaryType.class)
    @Column(name = "licence_category_scope", columnDefinition = "jsonb")
    private List<String> licenceCategoryScope;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    /** e.g. popular, best_value */
    @Column(length = 50)
    private String badge;

    @Column(name = "available_from")
    private Instant availableFrom;

    @Column(name = "available_until")
    private Instant availableUntil;

    /** NULL = system_config device.default_max */
    @Column(name = "max_devices")
    private Integer maxDevices;

    /** NULL = system_config lease.default_days (lease.lifetime_days for LIFETIME) */
    @Column(name = "offline_lease_days")
    private Integer offlineLeaseDays;

    @OneToMany(mappedBy = "subscriptionPackage", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @Builder.Default
    private Set<SubscriptionPackageTranslation> translations = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Double getAmountMajor() {
        return amountMinor / 100.0;
    }

    public void setAmountMajor(Double amount) {
        this.amountMinor = (int) Math.round(amount * 100);
    }

    /** Active and within its availability window. */
    public boolean isAvailableAt(Instant now) {
        return Boolean.TRUE.equals(isActive)
                && (availableFrom == null || !now.isBefore(availableFrom))
                && (availableUntil == null || now.isBefore(availableUntil));
    }

    public boolean isLifetime() {
        return "LIFETIME".equalsIgnoreCase(period) || (durationMonths == null && durationDays == null);
    }

    /**
     * The discounted price in santim when a sale is running at {@code now}, else {@code null}.
     * {@link #salePriceMinor} wins; otherwise the legacy pair applies:
     * PERCENTAGE = sale_value percent off, FIXED = sale_value birr off.
     */
    public Integer activeSalePriceMinor(Instant now) {
        if (amountMinor == null) return null;
        if (saleExpireAt != null && !now.isBefore(saleExpireAt)) return null;
        Integer sale = null;
        if (salePriceMinor != null) {
            sale = salePriceMinor;
        } else if (saleType == SaleType.PERCENTAGE && saleValue != null && saleValue.signum() > 0) {
            BigDecimal pct = saleValue.min(BigDecimal.valueOf(100));
            sale = BigDecimal.valueOf(amountMinor)
                    .multiply(BigDecimal.valueOf(100).subtract(pct))
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).intValue();
        } else if (saleType == SaleType.FIXED && saleValue != null && saleValue.signum() > 0) {
            sale = amountMinor - saleValue.movePointRight(2).setScale(0, RoundingMode.HALF_UP).intValue();
        }
        if (sale == null || sale < 0 || sale >= amountMinor) return null;
        return sale;
    }

    /** What a buyer pays at {@code now}, in santim. */
    public int effectivePriceMinor(Instant now) {
        Integer sale = activeSalePriceMinor(now);
        return sale != null ? sale : (amountMinor == null ? 0 : amountMinor);
    }
}
