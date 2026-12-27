package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserRoleRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.AdminUserDetailResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.AdminUserListResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminUserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - User Management", description = "Administrative user management endpoints")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {
    
    private final AdminUserService adminUserService;
    private final SecurityUtils securityUtils;
    
    @GetMapping
    @Operation(summary = "List all users with filtering",
               description = "Get paginated list of users with optional filters")
    public ResponseEntity<ApiResponse<PageResponse<AdminUserListResponse>>> listUsers(
            @Parameter(description = "Filter by role (not applied yet)")
            @RequestParam(required = false) String role,
            @Parameter(description = "Filter by status (active, inactive)")
            @RequestParam(required = false) String status,
            @Parameter(description = "Search by email or name")
            @RequestParam(required = false) String search,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(required = false, defaultValue = "0") int page,
            @Parameter(description = "Page size")
            @RequestParam(required = false, defaultValue = "20") int size) {
        
        PageResponse<AdminUserListResponse> response = 
                adminUserService.listUsers(role, status, search, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/{id}")
    @Operation(summary = "Get user details",
               description = "Get detailed information about a specific user")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> getUserDetails(
            @Parameter(description = "User ID")
            @PathVariable UUID id) {
        
        AdminUserDetailResponse response = adminUserService.getUserDetails(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}/role")
    @Operation(summary = "Update user role",
               description = "Change a user's role (student, admin, data_entry, co_owner)")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> updateUserRole(
            @AuthenticationPrincipal UserDetails admin,
            @Parameter(description = "User ID")
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRoleRequest request) {
        
        AdminUserDetailResponse response = adminUserService.updateUserRole(
                securityUtils.getUserIdFromUserDetails(admin), id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}/status")
    @Operation(summary = "Activate/deactivate user",
               description = "Enable or disable a user account")
    public ResponseEntity<ApiResponse<AdminUserDetailResponse>> updateUserStatus(
            @AuthenticationPrincipal UserDetails admin,
            @Parameter(description = "User ID")
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        
        AdminUserDetailResponse response = adminUserService.updateUserStatus(
                securityUtils.getUserIdFromUserDetails(admin), id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
