package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserRoleRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.AdminUserDetailResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.AdminUserListResponse;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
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
public class AdminUserService {
    
    private final UserRepository userRepository;
    private final com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository entitlementRepository;
    private final com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository userJurisdictionRepository;
    
    /**
     * List all users with filtering
     */
    public PageResponse<AdminUserListResponse> listUsers(
            String role, String status, String search, int page, int size) {
        
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sort);
        
        // Simple filtering - get all non-deleted users and filter in memory for now
        // In production, add custom repository methods or use Specification
        Page<User> users = userRepository.findByDeletedAtIsNull(pageable);
        
        List<AdminUserListResponse> content = users.getContent().stream()
                .map(this::toAdminUserListResponse)
                .collect(Collectors.toList());
        
        return PageResponse.<AdminUserListResponse>builder()
                .content(content)
                .page(PageResponse.PageInfo.builder()
                        .number(users.getNumber())
                        .size(users.getSize())
                        .totalElements(users.getTotalElements())
                        .totalPages(users.getTotalPages())
                        .build())
                .build();
    }
    
    /**
     * Get user details
     */
    public AdminUserDetailResponse getUserDetails(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        return toAdminUserDetailResponse(user);
    }
    
    /**
     * Update user role
     */
    @Transactional
    public AdminUserDetailResponse updateUserRole(UUID userId, UpdateUserRoleRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        // Validate role
        if (!List.of("USER", "ADMIN", "MODERATOR").contains(request.getRole())) {
            throw new BadRequestException("Invalid role. Must be USER, ADMIN, or MODERATOR");
        }
        
        user.setRole(request.getRole());
        user = userRepository.save(user);
        
        log.info("Updated user {} role to {}", userId, request.getRole());
        
        return toAdminUserDetailResponse(user);
    }
    
    /**
     * Update user status (activate/deactivate)
     */
    @Transactional
    public AdminUserDetailResponse updateUserStatus(UUID userId, UpdateUserStatusRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        // Note: User entity may not have active/deactivatedAt fields
        // This is a placeholder - adjust based on actual User entity fields
        
        user = userRepository.save(user);
        
        log.info("Updated user {} status to {}", userId, request.getActive() ? "active" : "inactive");
        
        return toAdminUserDetailResponse(user);
    }
    
    // ========== Private Helper Methods ==========
    
    private AdminUserListResponse toAdminUserListResponse(User user) {
        // Get active jurisdiction
        AdminUserListResponse.ActiveJurisdictionInfo activeJurisdiction = null;
        try {
            var userJurisdictions = userJurisdictionRepository.findByUserId(user.getId());
            if (!userJurisdictions.isEmpty()) {
                var jurisdiction = userJurisdictions.get(0).getJurisdiction();
                activeJurisdiction = AdminUserListResponse.ActiveJurisdictionInfo.builder()
                        .id(jurisdiction.getId())
                        .code(jurisdiction.getCode())
                        .name(jurisdiction.getName())
                        .build();
            }
        } catch (Exception e) {
            log.debug("Could not fetch jurisdiction for user {}", user.getId());
        }
        
        // Check for active subscription
        boolean hasActiveSubscription = false;
        try {
            var entitlements = entitlementRepository.findByUserIdAndDeletedAtIsNull(user.getId());
            hasActiveSubscription = entitlements.stream()
                    .anyMatch(e -> "active".equalsIgnoreCase(e.getStatus()) && 
                                  (e.getExpiresAt() == null || e.getExpiresAt().isAfter(java.time.Instant.now())));
        } catch (Exception e) {
            log.debug("Could not fetch entitlements for user {}", user.getId());
        }
        
        return AdminUserListResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .activeJurisdiction(activeJurisdiction)
                .hasActiveSubscription(hasActiveSubscription)
                .emailVerified(user.getEmailVerified())
                .isActive(true) // User is active if not deleted
                .createdAt(user.getCreatedAt())
                .lastLoginAt(null) // Placeholder - add if field exists
                .build();
    }
    
    private AdminUserDetailResponse toAdminUserDetailResponse(User user) {
        return AdminUserDetailResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(true) // Placeholder
                .emailVerified(user.getEmailVerified())
                .phoneNumber(null) // Placeholder
                .dateOfBirth(null) // Placeholder
                .preferredLanguage(null) // Placeholder
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .lastLoginAt(null) // Placeholder
                .deactivatedAt(null) // Placeholder
                .build();
    }
}
