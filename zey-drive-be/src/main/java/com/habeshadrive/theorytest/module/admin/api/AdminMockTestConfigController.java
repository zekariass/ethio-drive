package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateMockTestConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateMockTestConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.MockTestConfigAdminResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminMockTestConfigService;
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
@RequestMapping("/api/v1/admin/mock-test-configs")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Mock Test Configuration", description = "Administrative mock test configuration management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminMockTestConfigController {

    private final AdminMockTestConfigService adminMockTestConfigService;

    @PostMapping
    @Operation(summary = "Create mock test configuration",
            description = "Create a new mock test configuration for a jurisdiction")
    public ResponseEntity<ApiResponse<MockTestConfigAdminResponse>> createConfig(
            @Valid @RequestBody CreateMockTestConfigRequest request) {

        MockTestConfigAdminResponse response = adminMockTestConfigService.createMockTestConfig(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "List all mock test configurations",
            description = "Get all mock test configurations for all jurisdictions")
    public ResponseEntity<ApiResponse<List<MockTestConfigAdminResponse>>> listConfigs() {

        List<MockTestConfigAdminResponse> response = adminMockTestConfigService.listAllConfigs();
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get mock test configuration by ID",
            description = "Get detailed information about a specific mock test configuration")
    public ResponseEntity<ApiResponse<MockTestConfigAdminResponse>> getConfigById(
            @Parameter(description = "Mock test config ID")
            @PathVariable Long id) {

        MockTestConfigAdminResponse response = adminMockTestConfigService.getConfigById(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/jurisdiction/{jurisdictionId}")
    @Operation(summary = "Get all mock test configurations by jurisdiction",
            description = "Get all mock test configurations for a specific jurisdiction")
    public ResponseEntity<ApiResponse<List<MockTestConfigAdminResponse>>> getConfigsByJurisdiction(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long jurisdictionId) {

        List<MockTestConfigAdminResponse> response = adminMockTestConfigService.getConfigsByJurisdiction(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/jurisdiction/{jurisdictionId}/licence-category/{licenceCategoryId}")
    @Operation(summary = "Get mock test configuration by jurisdiction and licence category",
            description = "Get mock test configuration for a specific jurisdiction and licence category")
    public ResponseEntity<ApiResponse<MockTestConfigAdminResponse>> getConfigByJurisdictionAndLicenceCategory(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long jurisdictionId,
            @Parameter(description = "Licence Category ID")
            @PathVariable Long licenceCategoryId) {

        MockTestConfigAdminResponse response = adminMockTestConfigService.getConfigByJurisdictionAndLicenceCategory(jurisdictionId, licenceCategoryId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update mock test configuration",
            description = "Update mock test configuration details")
    public ResponseEntity<ApiResponse<MockTestConfigAdminResponse>> updateConfig(
            @Parameter(description = "Mock test config ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateMockTestConfigRequest request) {

        MockTestConfigAdminResponse response = adminMockTestConfigService.updateConfig(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete mock test configuration",
            description = "Delete a mock test configuration")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteConfig(
            @Parameter(description = "Mock test config ID")
            @PathVariable Long id) {

        adminMockTestConfigService.deleteConfig(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
