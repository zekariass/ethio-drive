package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.GrantEntitlementRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateEntitlementStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.EntitlementAdminResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.PaymentProvider;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminEntitlementService {
    
    private final EntitlementRepository entitlementRepository;
    private final UserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository userJurisdictionRepository;
    
    /**
     * List all entitlements
     */
    public List<EntitlementAdminResponse> listAllEntitlements() {
        return entitlementRepository.findAll().stream()
                .map(this::toEntitlementAdminResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Manually grant entitlement to a user
     */
    @Transactional
    public EntitlementAdminResponse grantEntitlement(GrantEntitlementRequest request) {
        // Validate user exists and is not deleted
        User user = userRepository.findByIdAndDeletedAtIsNull(request.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", request.getUserId()));
        
        // Get user's active jurisdiction from UserJurisdiction table
        Jurisdiction jurisdiction = null;
        try {
            var userJurisdictions = userJurisdictionRepository.findByUserId(request.getUserId());
            if (!userJurisdictions.isEmpty()) {
                jurisdiction = userJurisdictions.get(0).getJurisdiction();
            }
        } catch (Exception e) {
            log.warn("Could not fetch user jurisdiction for user {}", request.getUserId());
        }
        
        // Fallback to first available jurisdiction if user has none
        if (jurisdiction == null) {
            jurisdiction = jurisdictionRepository.findAll().stream()
                    .findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "any", "none"));
        }
        
        Entitlement entitlement = Entitlement.builder()
                .userId(request.getUserId())
                .jurisdiction(jurisdiction)
                .provider(PaymentProvider.CHAPA)
                .purchaseType(request.getType()) // subscription or lifetime
                .billingPeriod(request.getType().equals("lifetime") ? "lifetime" : "manual")
                .status("active")
                .startsAt(request.getStartsAt())
                .expiresAt(request.getExpiresAt())
                .autoRenew(false)
                .build();
        
        entitlement = entitlementRepository.save(entitlement);
        
        log.info("Manually granted {} entitlement to user {} - Reason: {}", 
                request.getType(), user.getEmail(), request.getReason());
        
        return toEntitlementAdminResponse(entitlement);
    }
    
    /**
     * Update entitlement status
     */
    @Transactional
    public EntitlementAdminResponse updateEntitlementStatus(Long entitlementId, UpdateEntitlementStatusRequest request) {
        Entitlement entitlement = entitlementRepository.findById(entitlementId)
                .orElseThrow(() -> new ResourceNotFoundException("Entitlement", "id", entitlementId));
        
        entitlement.setStatus(request.getStatus());
        
        if ("canceled".equalsIgnoreCase(request.getStatus()) || "cancelled".equalsIgnoreCase(request.getStatus()) || "expired".equalsIgnoreCase(request.getStatus())) {
            entitlement.setAutoRenew(false);
        }
        
        entitlement = entitlementRepository.save(entitlement);
        
        log.info("Updated entitlement {} status to {}", entitlementId, request.getStatus());
        
        return toEntitlementAdminResponse(entitlement);
    }
    
    // ========== Private Helper Methods ==========
    
    private EntitlementAdminResponse toEntitlementAdminResponse(Entitlement entitlement) {
        return EntitlementAdminResponse.builder()
                .id(entitlement.getId())
                .userId(entitlement.getUserId())
                .jurisdictionId(entitlement.getJurisdiction().getId())
                .jurisdictionCode(entitlement.getJurisdiction().getCode())
                .jurisdictionName(entitlement.getJurisdiction().getName())
                .entitlementType(entitlement.getPurchaseType())
                .type(entitlement.getBillingPeriod())
                .provider(entitlement.getProvider() != null ? entitlement.getProvider().getValue() : "chapa")
                .providerRef(null)
                .status(entitlement.getStatus())
                .autoRenew(entitlement.getAutoRenew())
                .startsAt(entitlement.getStartsAt())
                .expiresAt(entitlement.getExpiresAt())
                .createdAt(entitlement.getCreatedAt())
                .updatedAt(entitlement.getUpdatedAt())
                .build();
    }
}
