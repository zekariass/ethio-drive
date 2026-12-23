package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.AdminText;
import com.habeshadrive.theorytest.common.i18n.TranslationDescriptors;
import com.habeshadrive.theorytest.common.i18n.TranslationService;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.domain.BillingPeriod;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.UpdateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminSubscriptionPackageService {
    
    private final SubscriptionPackageRepository packageRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final TranslationService translationService;

    private void applyText(SubscriptionPackage pkg, String name, String description, java.util.Map<String, Object> translations) {
        java.util.Map<String, String> source = new java.util.LinkedHashMap<>();
        source.put("name", name);
        source.put("description", description);
        translationService.setSource(pkg, TranslationDescriptors.SUBSCRIPTION_PACKAGES, source);
        translationService.applyLoose(pkg, TranslationDescriptors.SUBSCRIPTION_PACKAGES, translations);
    }
    
    /**
     * Create a new subscription package
     */
    @Transactional
    public SubscriptionPackageResponse createPackage(CreateSubscriptionPackageRequest request) {
        // Validate jurisdiction exists
        if (!jurisdictionRepository.existsById(request.getJurisdictionId())) {
            throw new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId().toString());
        }
        
        // Check if code already exists
        if (packageRepository.existsByCode(request.getCode())) {
            throw new BadRequestException("Package code already exists: " + request.getCode());
        }
        
        // Validate billing period format
        try {
            BillingPeriod.validate(request.getPeriod());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid billing period: " + e.getMessage());
        }
        // The period is copied onto payments and entitlements, whose table only accepts N_DAY / N_MONTH /
        // N_YEAR / LIFETIME in capitals, and access length comes from durationMonths or durationDays:
        // anything else (MONTHLY, 2_WEEK) would let a learner pay and then fail to get access.
        String period = request.getPeriod().trim().toUpperCase();
        if (!period.matches("LIFETIME|[1-9][0-9]*_(MONTH|YEAR)|[1-9][0-9]{0,2}_DAY")) {
            throw new BadRequestException("Billing period must be N_DAY (up to 999), N_MONTH, N_YEAR or LIFETIME (for example 7_DAY or 3_MONTH)");
        }
        Short durationDays = null;
        if (period.endsWith("_DAY")) {
            short days = Short.parseShort(period.substring(0, period.indexOf('_')));
            if (request.getDurationMonths() != null) {
                throw new BadRequestException("A day package (" + period + ") must not have durationMonths");
            }
            if (request.getDurationDays() != null && request.getDurationDays() != days) {
                throw new BadRequestException("durationDays must be " + days + " for period " + period);
            }
            durationDays = days;
        } else if (request.getDurationDays() != null) {
            throw new BadRequestException("durationDays is only for N_DAY packages");
        }
        if (!period.equals("LIFETIME") && !period.endsWith("_DAY") && request.getDurationMonths() != null) {
            int n = Integer.parseInt(period.substring(0, period.indexOf('_')));
            int months = period.endsWith("_YEAR") ? n * 12 : n;
            if (request.getDurationMonths() != months) {
                throw new BadRequestException("durationMonths must be " + months + " for period " + period);
            }
        }
        request.setPeriod(period);
        
        SubscriptionPackage pkg = SubscriptionPackage.builder()
                .jurisdictionId(request.getJurisdictionId())
                .code(request.getCode())
                .amountMinor(request.getAmountMinor())
                .currency(request.getCurrency() != null ? request.getCurrency() : "ETB")
                .durationMonths(request.getDurationMonths())
                .durationDays(durationDays)
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0)
                .badge(request.getBadge())
                .availableFrom(request.getAvailableFrom())
                .availableUntil(request.getAvailableUntil())
                .maxDevices(request.getMaxDevices())
                .offlineLeaseDays(request.getOfflineLeaseDays())
                .period(request.getPeriod())
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .saleType(request.getSaleType() != null ? request.getSaleType() : com.habeshadrive.theorytest.module.payment.domain.SaleType.NONE)
                .saleValue(request.getSaleValue())
                .saleExpireAt(request.getSaleExpireAt())
                .salePriceMinor(request.getSalePriceMinor())
                .licenceCategoryScope(normalizeScope(request.getLicenceCategoryScope()))
                .build();
        validatePricing(pkg);
        applyText(pkg, request.getName(), request.getDescription(), request.getTranslations());
        translationService.requireSource(pkg, "Subscription package");
        
        pkg = packageRepository.save(pkg);
        log.info("Created subscription package: {} for jurisdiction: {}", pkg.getCode(), pkg.getJurisdictionId());
        
        return toResponse(pkg);
    }
    
    /**
     * Update an existing subscription package
     */
    @Transactional
    public SubscriptionPackageResponse updatePackage(Long packageId, UpdateSubscriptionPackageRequest request) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        
        applyText(pkg, request.getName(), request.getDescription(), request.getTranslations());
        if (request.getDurationMonths() != null) {
            pkg.setDurationMonths(request.getDurationMonths());
        }
        if (request.getSortOrder() != null) {
            pkg.setSortOrder(request.getSortOrder());
        }
        if (request.getBadge() != null) {
            pkg.setBadge(request.getBadge().isBlank() ? null : request.getBadge());
        }
        if (request.getAvailableFrom() != null) {
            pkg.setAvailableFrom(request.getAvailableFrom());
        }
        if (request.getAvailableUntil() != null) {
            pkg.setAvailableUntil(request.getAvailableUntil());
        }
        if (request.getMaxDevices() != null) {
            pkg.setMaxDevices(request.getMaxDevices());
        }
        if (request.getOfflineLeaseDays() != null) {
            pkg.setOfflineLeaseDays(request.getOfflineLeaseDays());
        }
        if (request.getAmountMinor() != null) {
            pkg.setAmountMinor(request.getAmountMinor());
        }
        if (request.getCurrency() != null) {
            pkg.setCurrency(request.getCurrency());
        }
        if (request.getIsActive() != null) {
            pkg.setIsActive(request.getIsActive());
        }
        if (request.getSaleType() != null) {
            pkg.setSaleType(request.getSaleType());
        }
        if (request.getSaleValue() != null) {
            pkg.setSaleValue(request.getSaleValue());
        }
        if (request.getSaleExpireAt() != null) {
            pkg.setSaleExpireAt(request.getSaleExpireAt());
        }
        if (request.getSalePriceMinor() != null) {
            pkg.setSalePriceMinor(request.getSalePriceMinor());
        }
        if (Boolean.TRUE.equals(request.getClearSale())) {
            pkg.setSalePriceMinor(null);
            pkg.setSaleType(com.habeshadrive.theorytest.module.payment.domain.SaleType.NONE);
            pkg.setSaleValue(null);
            pkg.setSaleExpireAt(null);
        }
        if (Boolean.TRUE.equals(request.getClearAvailability())) {
            pkg.setAvailableFrom(null);
            pkg.setAvailableUntil(null);
        }
        if (request.getLicenceCategoryScope() != null) {
            pkg.setLicenceCategoryScope(normalizeScope(request.getLicenceCategoryScope()));
        }
        if (request.getDurationMonths() != null && request.getDurationMonths() <= 0) {
            throw new BadRequestException("durationMonths must be positive");
        }
        validatePricing(pkg);
        
        pkg = packageRepository.save(pkg);
        log.info("Updated subscription package: {}", pkg.getCode());
        
        return toResponse(pkg);
    }
    
    private static java.util.List<String> normalizeScope(java.util.List<String> scope) {
        if (scope == null) return null;
        java.util.List<String> codes = scope.stream()
                .filter(c -> c != null && !c.isBlank())
                .map(c -> c.trim().toUpperCase())
                .distinct()
                .collect(Collectors.toList());
        return codes.isEmpty() ? null : codes;
    }

    private static void validatePricing(SubscriptionPackage pkg) {
        if (pkg.getSalePriceMinor() != null && pkg.getAmountMinor() != null
                && pkg.getSalePriceMinor() >= pkg.getAmountMinor()) {
            throw new BadRequestException("salePriceMinor must be lower than amountMinor");
        }
        if (pkg.getAvailableFrom() != null && pkg.getAvailableUntil() != null
                && !pkg.getAvailableFrom().isBefore(pkg.getAvailableUntil())) {
            throw new BadRequestException("availableFrom must be before availableUntil");
        }
        if (pkg.getMaxDevices() != null && pkg.getMaxDevices() < 1) {
            throw new BadRequestException("maxDevices must be at least 1");
        }
        if (pkg.getOfflineLeaseDays() != null && pkg.getOfflineLeaseDays() < 1) {
            throw new BadRequestException("offlineLeaseDays must be at least 1");
        }
        boolean lifetime = "LIFETIME".equalsIgnoreCase(pkg.getPeriod());
        boolean days = pkg.getPeriod() != null && pkg.getPeriod().toUpperCase().endsWith("_DAY");
        if (lifetime && (pkg.getDurationMonths() != null || pkg.getDurationDays() != null)) {
            throw new BadRequestException("A LIFETIME package must not have durationMonths");
        }
        if (days && pkg.getDurationMonths() != null) {
            throw new BadRequestException("A day package (" + pkg.getPeriod() + ") must not have durationMonths");
        }
        if (days && pkg.getDurationDays() == null) {
            throw new BadRequestException("durationDays is required for a day package");
        }
        if (!lifetime && !days && pkg.getDurationMonths() == null) {
            throw new BadRequestException("durationMonths is required unless period is LIFETIME or N_DAY");
        }
    }

    /**
     * Reorder packages: the given ids get sortOrder 10, 20, 30 ... in that order.
     * Packages not listed keep their sortOrder.
     */
    @Transactional
    public List<SubscriptionPackageResponse> reorder(List<Long> orderedIds) {
        if (orderedIds == null || orderedIds.isEmpty()) {
            throw new BadRequestException("ids must not be empty");
        }
        int order = 10;
        for (Long id : orderedIds) {
            SubscriptionPackage pkg = packageRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", String.valueOf(id)));
            pkg.setSortOrder(order);
            order += 10;
            packageRepository.save(pkg);
        }
        return listAllPackages();
    }

    /**
     * Activate a subscription package
     */
    @Transactional
    public SubscriptionPackageResponse activatePackage(Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        
        pkg.setIsActive(true);
        pkg = packageRepository.save(pkg);
        log.info("Activated subscription package: {}", pkg.getCode());
        
        return toResponse(pkg);
    }
    
    /**
     * Deactivate a subscription package
     */
    @Transactional
    public SubscriptionPackageResponse deactivatePackage(Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        
        pkg.setIsActive(false);
        pkg = packageRepository.save(pkg);
        log.info("Deactivated subscription package: {}", pkg.getCode());
        
        return toResponse(pkg);
    }
    
    /**
     * Delete a subscription package
     */
    @Transactional
    public void deletePackage(Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        
        packageRepository.delete(pkg);
        log.info("Deleted subscription package: {}", pkg.getCode());
    }
    
    /**
     * Get package by ID
     */
    public SubscriptionPackageResponse getPackageById(Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId.toString()));
        return toResponse(pkg);
    }
    
    /**
     * Get package by code
     */
    public SubscriptionPackageResponse getPackageByCode(String code) {
        SubscriptionPackage pkg = packageRepository.findByCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "code", code));
        return toResponse(pkg);
    }
    
    /**
     * List all packages for a jurisdiction
     */
    public List<SubscriptionPackageResponse> listPackagesByJurisdiction(Long jurisdictionId) {
        return packageRepository.findByJurisdictionIdOrderByAmountMinorAsc(jurisdictionId)
                .stream()
                .sorted(java.util.Comparator.comparing((SubscriptionPackage p) -> p.getSortOrder() == null ? 0 : p.getSortOrder())
                        .thenComparing(SubscriptionPackage::getAmountMinor))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * List all packages
     */
    public List<SubscriptionPackageResponse> listAllPackages() {
        return packageRepository.findAll()
                .stream()
                .sorted(java.util.Comparator.comparing((SubscriptionPackage p) -> p.getSortOrder() == null ? 0 : p.getSortOrder())
                        .thenComparing(SubscriptionPackage::getAmountMinor))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Search packages by name or code
     */
    public List<SubscriptionPackageResponse> searchPackages(String search, Long jurisdictionId) {
        List<SubscriptionPackage> packages;
        
        if (jurisdictionId != null) {
            packages = packageRepository.searchByNameOrCodeInJurisdiction(jurisdictionId, search);
        } else {
            packages = packageRepository.searchByNameOrCode(search);
        }
        
        return packages.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Convert entity to response DTO
     */
    private SubscriptionPackageResponse toResponse(SubscriptionPackage pkg) {
        return SubscriptionPackageResponse.builder()
                .id(pkg.getId())
                .jurisdictionId(pkg.getJurisdictionId())
                .jurisdictionCode(pkg.getJurisdiction() != null ? pkg.getJurisdiction().getCode() : null)
                .jurisdictionName(pkg.getJurisdiction() != null ? pkg.getJurisdiction().getName() : null)
                .code(pkg.getCode())
                .name(AdminText.packageName(pkg))
                .description(AdminText.packageDescription(pkg))
                .featuresMd(com.habeshadrive.theorytest.common.i18n.TextResolver.source(pkg.getTranslations(),
                        com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackageTranslation::getFeaturesMd))
                .translations(translationService.toMap(pkg, TranslationDescriptors.SUBSCRIPTION_PACKAGES))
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
                .configuredSalePriceMinor(pkg.getSalePriceMinor())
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
