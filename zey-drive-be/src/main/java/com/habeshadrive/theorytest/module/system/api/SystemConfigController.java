package com.habeshadrive.theorytest.module.system.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.system.dto.request.UpdateSystemConfigRequest;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import com.habeshadrive.theorytest.module.system.service.SystemConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1/system/config")
@RequiredArgsConstructor
@Tag(name = "System Configuration", description = "System configuration management")
public class SystemConfigController {
    
    private final SystemConfigService systemConfigService;
    
    @GetMapping
    @Operation(summary = "Get all system configurations")
    @SecurityRequirement(name = "Bearer Authentication")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<SystemConfigResponse>>> getAllConfigs() {
        List<SystemConfigResponse> configs = systemConfigService.getAllConfigs();
        return ResponseEntity.ok(ApiResponse.success(configs));
    }
    
    @GetMapping("/{configKey}")
    @Operation(summary = "Get system configuration by key")
    @SecurityRequirement(name = "Bearer Authentication")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> getConfigByKey(@PathVariable String configKey) {
        SystemConfigResponse config = systemConfigService.getConfigByKey(configKey);
        return ResponseEntity.ok(ApiResponse.success(config));
    }
    
    @PutMapping("/{configKey}")
    @Operation(summary = "Update system configuration")
    @SecurityRequirement(name = "Bearer Authentication")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SystemConfigResponse>> updateConfig(
            @PathVariable String configKey,
            @Valid @RequestBody UpdateSystemConfigRequest request) {
        SystemConfigResponse config = systemConfigService.updateConfig(configKey, request);
        return ResponseEntity.ok(ApiResponse.success(config));
    }
}