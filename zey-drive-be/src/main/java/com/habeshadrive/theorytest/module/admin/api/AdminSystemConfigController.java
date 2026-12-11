package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateSystemConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateSystemConfigValueRequest;
import com.habeshadrive.theorytest.module.admin.service.AdminSystemConfigService;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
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

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/system-config")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - System Configuration", description = "Administrative system configuration management")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminSystemConfigController {
    
    private final AdminSystemConfigService adminSystemConfigService;
    
    @PostMapping
    @Operation(summary = "Create system config",
               description = "Create a new system configuration")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> createConfig(
            @Valid @RequestBody CreateSystemConfigRequest request) {
        
        SystemConfigResponse response = adminSystemConfigService.createConfig(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}")
    @Operation(summary = "Update system config",
               description = "Update system configuration value")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> updateConfig(
            @Parameter(description = "Config ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateSystemConfigValueRequest request) {
        
        SystemConfigResponse response = adminSystemConfigService.updateConfig(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
