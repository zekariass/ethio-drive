package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import com.habeshadrive.theorytest.module.payment.domain.SaleType;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubscriptionPackageResponse {
    
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private String code;
    private String name;
    private String description;
    private Integer amountMinor; // Amount in santim
    private Double amountMajor; // Amount in birr
    private String currency;
    private String period;
    private String periodDisplay;
    private Boolean isActive;
    private SaleType saleType;
    private BigDecimal saleValue;
    private Instant saleExpireAt;
    private Short durationMonths;
    /** Length in days for an N_DAY package (then durationMonths is null). */
    private Short durationDays;
    private Integer sortOrder;
    private String badge;
    private Instant availableFrom;
    private Instant availableUntil;
    private Integer maxDevices;
    private Integer offlineLeaseDays;
    private Boolean isLifetime;
    /** Discounted price while a sale runs (santim); omitted when no sale is active. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Integer salePriceMinor;
    /** When the running sale ends; omitted when no sale or open-ended. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Instant saleEndsAt;
    /** What the buyer pays now (salePriceMinor when on sale, else amountMinor). */
    private Integer payableMinor;
    /** Licence category codes this package unlocks; empty = all. */
    private java.util.List<String> licenceCategoryScope;
    /** Admin responses only: the configured explicit sale price, even when inactive. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Integer configuredSalePriceMinor;
    /** Admin responses only: all languages */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private java.util.Map<String, java.util.Map<String, String>> translations;
    /** Public responses only: TRUE when name/description came from a fallback language */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Boolean fallback;
    private String featuresMd;
    private Instant createdAt;
    private Instant updatedAt;
}
