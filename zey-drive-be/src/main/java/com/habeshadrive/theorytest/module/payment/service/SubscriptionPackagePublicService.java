package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.payment.domain.BillingPeriod;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habeshadrive.theorytest.common.i18n.ContentText;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SubscriptionPackagePublicService {
    
    private final SubscriptionPackageRepository packageRepository;
    private final ContentText contentText;
    private final com.habeshadrive.theorytest.module.subscription.service.DefaultJurisdictionService defaultJurisdictionService;

    /**
     * CONTRACT §8: active and currently available packages, sorted by sortOrder then price.
     * {@code jurisdictionId} is optional; it defaults to the single (Ethiopia) jurisdiction.
     */
    public List<SubscriptionPackageResponse> getAvailablePackages(Long jurisdictionId) {
        return getActivePackagesByJurisdiction(jurisdictionId != null
                ? jurisdictionId : defaultJurisdictionService.defaultJurisdictionId());
    }
    
    /**
     * Get active subscription packages for a jurisdiction
     */
    public List<SubscriptionPackageResponse> getActivePackagesByJurisdiction(Long jurisdictionId) {
        Instant now = Instant.now();
        return packageRepository.findActiveByJurisdictionId(jurisdictionId)
                .stream()
                .filter(p -> p.isAvailableAt(now))
                .sorted(Comparator.comparing((SubscriptionPackage p) -> p.getSortOrder() == null ? 0 : p.getSortOrder())
                        .thenComparing(SubscriptionPackage::getAmountMinor))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Get package details by ID
     */
    public SubscriptionPackageResponse getPackageById(Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        
        if (!pkg.getIsActive()) {
            throw new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString());
        }
        
        return toResponse(pkg);
    }
    
    /**
     * Get package details by code
     */
    public SubscriptionPackageResponse getPackageByCode(String code) {
        SubscriptionPackage pkg = packageRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "code", code));
        
        if (!pkg.getIsActive()) {
            throw new ResourceNotFoundException("SubscriptionPackage", "code", code);
        }
        
        return toResponse(pkg);
    }
    
    /**
     * Convert entity to response DTO
     */
    public SubscriptionPackageResponse toResponse(SubscriptionPackage pkg) {
        return SubscriptionPackageResponse.builder()
                .id(pkg.getId())
                .jurisdictionId(pkg.getJurisdictionId())
                .jurisdictionCode(pkg.getJurisdiction() != null ? pkg.getJurisdiction().getCode() : null)
                .jurisdictionName(pkg.getJurisdiction() != null ? pkg.getJurisdiction().getName() : null)
                .code(pkg.getCode())
                .name(contentText.packageName(pkg))
                .description(contentText.packageDescription(pkg))
                .featuresMd(contentText.packageFeatures(pkg))
                .fallback(contentText.packageFallback(pkg))
                .durationMonths(pkg.getDurationMonths())
                .durationDays(pkg.getDurationDays())
                .sortOrder(pkg.getSortOrder())
                .badge(pkg.getBadge())
                .availableFrom(pkg.getAvailableFrom())
                .availableUntil(pkg.getAvailableUntil())
                .maxDevices(pkg.getMaxDevices())
                .offlineLeaseDays(pkg.getOfflineLeaseDays())
                .isLifetime(pkg.isLifetime())
                .salePriceMinor(pkg.activeSalePriceMinor(java.time.Instant.now()))
                .saleEndsAt(pkg.activeSalePriceMinor(java.time.Instant.now()) != null ? pkg.getSaleExpireAt() : null)
                .payableMinor(pkg.effectivePriceMinor(java.time.Instant.now()))
                .licenceCategoryScope(pkg.getLicenceCategoryScope() != null ? pkg.getLicenceCategoryScope() : java.util.List.of())
                .amountMinor(pkg.getAmountMinor())
                .amountMajor(pkg.getAmountMajor())
                .currency(pkg.getCurrency())
                .period(pkg.getPeriod())
                .periodDisplay(BillingPeriod.getDisplayName(pkg.getPeriod()))
                .isActive(pkg.getIsActive())
                .saleType(pkg.getSaleType())
                .saleValue(pkg.getSaleValue())
                .saleExpireAt(pkg.getSaleExpireAt())
                .createdAt(pkg.getCreatedAt())
                .updatedAt(pkg.getUpdatedAt())
                .build();
    }
}
