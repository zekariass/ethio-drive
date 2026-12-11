package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.GrantEntitlementRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateEntitlementStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.EntitlementAdminResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminEntitlementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/entitlements")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Entitlement Management", description = "Administrative entitlement management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminEntitlementController {
    
    private final AdminEntitlementService adminEntitlementService;
    
    @GetMapping
    @Operation(summary = "List all entitlements",
               description = "Get all user entitlements")
    public ResponseEntity<ApiResponse<List<EntitlementAdminResponse>>> listEntitlements() {
        
        List<EntitlementAdminResponse> response = adminEntitlementService.listAllEntitlements();
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PostMapping("/grant")
    @Operation(summary = "Manually grant entitlement",
               description = "Grant an entitlement to a user manually")
    public ResponseEntity<ApiResponse<EntitlementAdminResponse>> grantEntitlement(
            @Valid @RequestBody GrantEntitlementRequest request) {
        
        EntitlementAdminResponse response = adminEntitlementService.grantEntitlement(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}/status")
    @Operation(summary = "Update entitlement status",
               description = "Update the status of an entitlement")
    public ResponseEntity<ApiResponse<EntitlementAdminResponse>> updateEntitlementStatus(
            @Parameter(description = "Entitlement ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateEntitlementStatusRequest request) {
        
        EntitlementAdminResponse response = adminEntitlementService.updateEntitlementStatus(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
