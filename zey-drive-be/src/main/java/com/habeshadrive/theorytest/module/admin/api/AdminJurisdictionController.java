package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateJurisdictionRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateJurisdictionRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.JurisdictionAdminResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminJurisdictionService;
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
@RequestMapping("/api/v1/admin/jurisdictions")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Jurisdiction Management", description = "Administrative jurisdiction management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminJurisdictionController {
    
    private final AdminJurisdictionService adminJurisdictionService;
    
    @PostMapping
    @Operation(summary = "Create jurisdiction",
               description = "Create a new jurisdiction")
    public ResponseEntity<ApiResponse<JurisdictionAdminResponse>> createJurisdiction(
            @Valid @RequestBody CreateJurisdictionRequest request) {
        
        JurisdictionAdminResponse response = adminJurisdictionService.createJurisdiction(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }
    
    @GetMapping
    @Operation(summary = "List all jurisdictions",
               description = "Get all jurisdictions including inactive ones, optionally filtered by country")
    public ResponseEntity<ApiResponse<List<JurisdictionAdminResponse>>> listJurisdictions(
            @Parameter(description = "Country ID (optional)")
            @RequestParam(required = false) Long countryId) {
        
        List<JurisdictionAdminResponse> response = adminJurisdictionService.listAllJurisdictions(countryId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}")
    @Operation(summary = "Update jurisdiction",
               description = "Update jurisdiction details")
    public ResponseEntity<ApiResponse<JurisdictionAdminResponse>> updateJurisdiction(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateJurisdictionRequest request) {
        
        JurisdictionAdminResponse response = adminJurisdictionService.updateJurisdiction(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete jurisdiction",
               description = "Soft delete a jurisdiction (deactivate)")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteJurisdiction(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long id) {
        
        adminJurisdictionService.deleteJurisdiction(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
