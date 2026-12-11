package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminSubscriptionPackageService;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.UpdateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/subscription-packages")
@RequiredArgsConstructor
@Tag(name = "Admin - Subscription Packages", description = "Admin endpoints for managing subscription packages")
@SecurityRequirement(name = "Bearer Authentication")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminSubscriptionPackageController {
    
    private final AdminSubscriptionPackageService packageService;
    
    @PostMapping
    @Operation(summary = "Create subscription package", description = "Create a new subscription package for a jurisdiction")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> createPackage(
            @Valid @RequestBody CreateSubscriptionPackageRequest request) {
        SubscriptionPackageResponse response = packageService.createPackage(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "Subscription package created successfully"));
    }
    
    @PutMapping("/{packageId}")
    @Operation(summary = "Update subscription package", description = "Update an existing subscription package")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> updatePackage(
            @PathVariable Long packageId,
            @Valid @RequestBody UpdateSubscriptionPackageRequest request) {
        SubscriptionPackageResponse response = packageService.updatePackage(packageId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "Subscription package updated successfully"));
    }
    
    @PutMapping("/reorder")
    @Operation(summary = "Reorder packages", description = "Body {\"ids\": [3, 1, 2]} sets sortOrder 10, 20, 30 in that order")
    public ResponseEntity<ApiResponse<List<SubscriptionPackageResponse>>> reorderPackages(
            @RequestBody java.util.Map<String, List<Long>> body) {
        return ResponseEntity.ok(ApiResponse.success(packageService.reorder(body.get("ids")), "Packages reordered"));
    }

    @PostMapping("/{packageId}/activate")
    @Operation(summary = "Activate subscription package", description = "Activate a subscription package")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> activatePackage(
            @PathVariable Long packageId) {
        SubscriptionPackageResponse response = packageService.activatePackage(packageId);
        return ResponseEntity.ok(ApiResponse.success(response, "Subscription package activated successfully"));
    }
    
    @PostMapping("/{packageId}/deactivate")
    @Operation(summary = "Deactivate subscription package", description = "Deactivate a subscription package")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> deactivatePackage(
            @PathVariable Long packageId) {
        SubscriptionPackageResponse response = packageService.deactivatePackage(packageId);
        return ResponseEntity.ok(ApiResponse.success(response, "Subscription package deactivated successfully"));
    }
    
    @DeleteMapping("/{packageId}")
    @Operation(summary = "Delete subscription package", description = "Delete a subscription package")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deletePackage(@PathVariable Long packageId) {
        packageService.deletePackage(packageId);
        return ResponseEntity.ok(ApiResponse.success(null, "Subscription package deleted successfully"));
    }
    
    @GetMapping("/{packageId}")
    @Operation(summary = "Get subscription package by ID", description = "Get subscription package details by ID")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> getPackageById(
            @PathVariable Long packageId) {
        SubscriptionPackageResponse response = packageService.getPackageById(packageId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/code/{code}")
    @Operation(summary = "Get subscription package by code", description = "Get subscription package details by code")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> getPackageByCode(
            @PathVariable String code) {
        SubscriptionPackageResponse response = packageService.getPackageByCode(code);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping
    @Operation(summary = "List all subscription packages", description = "List all subscription packages with optional jurisdiction filter")
    public ResponseEntity<ApiResponse<List<SubscriptionPackageResponse>>> listPackages(
            @Parameter(description = "Filter by jurisdiction ID")
            @RequestParam(required = false) Long jurisdictionId) {
        List<SubscriptionPackageResponse> response;
        if (jurisdictionId != null) {
            response = packageService.listPackagesByJurisdiction(jurisdictionId);
        } else {
            response = packageService.listAllPackages();
        }
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/search")
    @Operation(summary = "Search subscription packages", description = "Search subscription packages by name or code")
    public ResponseEntity<ApiResponse<List<SubscriptionPackageResponse>>> searchPackages(
            @Parameter(description = "Search term")
            @RequestParam String search,
            @Parameter(description = "Filter by jurisdiction ID")
            @RequestParam(required = false) Long jurisdictionId) {
        List<SubscriptionPackageResponse> response = packageService.searchPackages(search, jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
