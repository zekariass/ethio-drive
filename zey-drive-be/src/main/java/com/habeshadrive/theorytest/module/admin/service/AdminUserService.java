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
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminUserService {

    private static final String ROLE_STUDENT = "student";
    
    private final UserRepository userRepository;
    private final com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository entitlementRepository;
    private final com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository userJurisdictionRepository;
    private final com.habeshadrive.theorytest.module.auth.service.RefreshSessionService refreshSessions;
    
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
     * Change a user's role. Stored values are student, admin, data_entry and co_owner; USER / LEARNER are accepted for student.
     */
    @Transactional
    public AdminUserDetailResponse updateUserRole(UUID actingAdminId, UUID userId, UpdateUserRoleRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        String role = normalizeRole(request.getRole());

        if (role.equals(user.getRole())) {
            return toAdminUserDetailResponse(user);
        }
        // An admin can never remove their own access, so at least one admin always remains.
        if (userId.equals(actingAdminId)) {
            throw new BadRequestException("You cannot change your own role");
        }
        if (!ROLE_STUDENT.equals(role)) {
            if (Boolean.TRUE.equals(user.getIsGuest())) {
                throw new BadRequestException("A guest account cannot be staff. The person must sign in first.");
            }
            if (user.isDeactivated()) {
                throw new BadRequestException("Reactivate the account before giving it a staff role");
            }
        }

        user.setRole(role);
        user = userRepository.save(user);
        log.info("Admin {} changed the role of user {} to {}", actingAdminId, userId, role);
        return toAdminUserDetailResponse(user);
    }

    static String normalizeRole(String requested) {
        String r = requested == null ? "" : requested.trim().toLowerCase(Locale.ROOT);
        return switch (r) {
            case "student", "user", "learner" -> ROLE_STUDENT;
            case "admin" -> "admin";
            case "data_entry" -> "data_entry";
            case "co_owner" -> "co_owner";
            default -> throw new BadRequestException("Invalid role. Must be student, admin, data_entry or co_owner");
        };
    }

    /**
     * Deactivate or reactivate an account. A deactivated account keeps its data and purchases, but every sign-in,
     * token refresh and API call is refused. Content already unlocked offline stays open until the device's lease ends.
     */
    @Transactional
    public AdminUserDetailResponse updateUserStatus(UUID actingAdminId, UUID userId, UpdateUserStatusRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        boolean active = Boolean.TRUE.equals(request.getActive());

        if (!active && userId.equals(actingAdminId)) {
            throw new BadRequestException("You cannot deactivate your own account");
        }
        if (active != user.isDeactivated()) {
            return toAdminUserDetailResponse(user); // already in that state
        }

        user.setDeactivatedAt(active ? null : Instant.now());
        user = userRepository.save(user);
        if (!active) {
            // End every sign-in session, so reactivating later does not bring old sessions back.
            refreshSessions.revokeAll(userId);
        }
        log.info("Admin {} {} user {}", actingAdminId, active ? "reactivated" : "deactivated", userId);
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
                .phoneNumber(user.getPhoneNumber())
                .isGuest(Boolean.TRUE.equals(user.getIsGuest()))
                .fullName(user.getFullName())
                .role(user.getRole())
                .activeJurisdiction(activeJurisdiction)
                .hasActiveSubscription(hasActiveSubscription)
                .emailVerified(user.getEmailVerified())
                .isActive(!user.isDeactivated())
                .createdAt(user.getCreatedAt())
                .build();
    }
    
    private AdminUserDetailResponse toAdminUserDetailResponse(User user) {
        return AdminUserDetailResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(!user.isDeactivated())
                .emailVerified(user.getEmailVerified())
                .phoneNumber(user.getPhoneNumber())
                .isGuest(Boolean.TRUE.equals(user.getIsGuest()))
                .authProvider(user.getAuthProvider())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .deactivatedAt(user.getDeactivatedAt())
                .build();
    }
}
