package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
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
    
    /** The statuses the entitlements table accepts (chk_entitlements_status). */
    private static final List<String> ALLOWED_STATUSES = List.of("active", "expired", "canceled", "past_due", "unpaid");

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
        
        // Values must satisfy the table's checks (purchase type, billing period) and its rule of one active
        // entitlement per user and jurisdiction; breaking either used to surface as a 500.
        String type = request.getType().trim().toLowerCase();
        if (!type.equals("subscription") && !type.equals("lifetime")) {
            throw new BadRequestException("Type must be 'subscription' or 'lifetime'");
        }
        boolean lifetime = type.equals("lifetime");
        if (!lifetime && (request.getExpiresAt() == null || !request.getExpiresAt().isAfter(request.getStartsAt()))) {
            throw new BadRequestException("A time-limited grant needs an end date after its start date");
        }
        Long jurisdictionId = jurisdiction.getId();
        var current = entitlementRepository.findActiveEntitlementIgnoringExpiration(request.getUserId(), jurisdictionId);
        if (current.isPresent()) {
            Entitlement old = current.get();
            if (old.getExpiresAt() != null && old.getExpiresAt().isBefore(Instant.now())) {
                // Ran out but was never marked: close it so the new grant can be the active one.
                old.setStatus("expired");
                old.setAutoRenew(false);
                entitlementRepository.saveAndFlush(old);
            } else {
                throw new ConflictException("This user already has active access (entitlement " + old.getId()
                        + "). End or change that entitlement first.");
            }
        }

        Entitlement entitlement = Entitlement.builder()
                .userId(request.getUserId())
                .jurisdiction(jurisdiction)
                .provider(PaymentProvider.CHAPA)
                .purchaseType(type)
                .billingPeriod(lifetime ? "lifetime" : null)
                .status("active")
                .startsAt(request.getStartsAt())
                .expiresAt(lifetime ? null : request.getExpiresAt())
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
        
        String status = request.getStatus().trim().toLowerCase();
        if (status.equals("cancelled")) {
            status = "canceled"; // the table only knows the American spelling
        }
        if (!ALLOWED_STATUSES.contains(status)) {
            throw new BadRequestException("Status must be one of " + ALLOWED_STATUSES);
        }
        if (status.equals("active") && !"active".equals(entitlement.getStatus())) {
            Long jurisdictionId = entitlement.getJurisdiction() != null ? entitlement.getJurisdiction().getId() : null;
            var other = entitlementRepository.findActiveEntitlementIgnoringExpiration(entitlement.getUserId(), jurisdictionId);
            if (other.isPresent() && !other.get().getId().equals(entitlementId)) {
                throw new ConflictException("This user already has another active entitlement (" + other.get().getId()
                        + "). End it first.");
            }
        }
        entitlement.setStatus(status);

        if (!status.equals("active")) {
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
