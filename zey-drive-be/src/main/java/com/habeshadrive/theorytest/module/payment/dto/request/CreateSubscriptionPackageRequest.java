package com.habeshadrive.theorytest.module.payment.dto.request;

import com.habeshadrive.theorytest.module.payment.domain.SaleType;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateSubscriptionPackageRequest {
    
    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;
    
    @NotBlank(message = "Code is required")
    @Size(max = 50, message = "Code must not exceed 50 characters")
    @Pattern(regexp = "^[A-Z0-9_-]+$", message = "Code must contain only uppercase letters, numbers, hyphens, and underscores")
    private String code;
    
    /** Amharic (source) name; may instead be given as translations.am.name */
    @Size(max = 255, message = "Name must not exceed 255 characters")
    private String name;
    
    @Size(max = 1000, message = "Description must not exceed 1000 characters")
    private String description;
    
    @NotNull(message = "Amount is required")
    @Min(value = 0, message = "Amount must be non-negative")
    private Integer amountMinor; // Amount in cents
    
    /** Defaults to ETB */
    @Size(min = 3, max = 3, message = "Currency must be 3 characters (ISO code)")
    private String currency;
    
    @NotBlank(message = "Period is required")
    @Size(max = 20, message = "Period must not exceed 20 characters")
    private String period;
    
    private Boolean isActive;
    
    private SaleType saleType;
    
    @DecimalMin(value = "0.0", message = "Sale value must be non-negative")
    private BigDecimal saleValue;
    
    private Instant saleExpireAt;
    
    /** Duration in months; null = lifetime or an N_DAY package */
    private Short durationMonths;

    /** Duration in days for an N_DAY package; optional (taken from the period), must match it if given */
    private Short durationDays;

    private Integer sortOrder;

    /** e.g. popular | best_value */
    private String badge;

    private Instant availableFrom;

    private Instant availableUntil;

    /** Devices allowed per entitlement; null = system default (device.default_max) */
    private Integer maxDevices;

    /** Offline lease length; null = system default (lease.default_days) */
    private Integer offlineLeaseDays;

    /** Explicit sale price in santim; active until saleExpireAt (null = open-ended). Must be below amountMinor. */
    @Min(value = 0, message = "Sale price must be non-negative")
    private Integer salePriceMinor;

    /** Licence category codes the package unlocks; null/empty = all. */
    private java.util.List<String> licenceCategoryScope;

    /** {"am": {"name", "description", "featuresMd"}, "om": {...}} */
    private java.util.Map<String, Object> translations;
}
