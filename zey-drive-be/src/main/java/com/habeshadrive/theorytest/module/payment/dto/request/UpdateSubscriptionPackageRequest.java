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
public class UpdateSubscriptionPackageRequest {
    
    @Size(max = 255, message = "Name must not exceed 255 characters")
    private String name;
    
    @Size(max = 1000, message = "Description must not exceed 1000 characters")
    private String description;
    
    @Min(value = 0, message = "Amount must be non-negative")
    private Integer amountMinor;
    
    @Size(min = 3, max = 3, message = "Currency must be 3 characters (ISO code)")
    private String currency;
    
    private Boolean isActive;
    
    private SaleType saleType;
    
    @DecimalMin(value = "0.0", message = "Sale value must be non-negative")
    private BigDecimal saleValue;
    
    private Instant saleExpireAt;
    
    /** Duration in months; null = lifetime */
    private Short durationMonths;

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

    /** true = remove any sale (salePriceMinor, saleType, saleValue, saleExpireAt) */
    private Boolean clearSale;

    /** true = clear availableFrom/availableUntil */
    private Boolean clearAvailability;

    /** {"am": {"name", "description", "featuresMd"}, "om": {...}} */
    private java.util.Map<String, Object> translations;
}
