package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import com.habeshadrive.theorytest.module.payment.service.SubscriptionPackagePublicService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Subscription Packages", description = "Public endpoints for viewing subscription packages")
public class SubscriptionPackageController {
    
    private final SubscriptionPackagePublicService packageService;
    
    @GetMapping("/subscription-packages")
    @Operation(summary = "List purchasable packages (CONTRACT §8)",
               description = "Active, currently available packages sorted by sortOrder then price. Text is resolved "
                       + "to ?lang= / Accept-Language with an Amharic fallback. jurisdictionId defaults to Ethiopia.")
    public ResponseEntity<ApiResponse<List<SubscriptionPackageResponse>>> getAvailablePackages(
            @RequestParam(required = false) Long jurisdictionId) {
        return ResponseEntity.ok(ApiResponse.success(packageService.getAvailablePackages(jurisdictionId)));
    }

    @GetMapping("/jurisdictions/{jurisdictionId}/subscription-packages")
    @Operation(summary = "Get active subscription packages for jurisdiction",
               description = "Get all active subscription packages available for a specific jurisdiction")
    public ResponseEntity<ApiResponse<List<SubscriptionPackageResponse>>> getActivePackagesByJurisdiction(
            @PathVariable Long jurisdictionId) {
        List<SubscriptionPackageResponse> response = packageService.getActivePackagesByJurisdiction(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/subscription-packages/{packageId}")
    @Operation(summary = "Get subscription package by ID", description = "Get subscription package details by ID")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> getPackageById(
            @PathVariable Long packageId) {
        SubscriptionPackageResponse response = packageService.getPackageById(packageId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/subscription-packages/code/{code}")
    @Operation(summary = "Get subscription package by code", description = "Get subscription package details by code")
    public ResponseEntity<ApiResponse<SubscriptionPackageResponse>> getPackageByCode(
            @PathVariable String code) {
        SubscriptionPackageResponse response = packageService.getPackageByCode(code);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
