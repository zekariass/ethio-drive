package com.habeshadrive.theorytest.module.system.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import com.habeshadrive.theorytest.module.system.service.SystemConfigPublicService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1/system-config")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "System Configuration", description = "Get system configuration for user's jurisdiction")
public class SystemConfigPublicController {
    
    private final SystemConfigPublicService systemConfigPublicService;
    
    @GetMapping
    @Operation(summary = "Get system configs for user's jurisdiction",
               description = "Returns all system configuration values for the specified jurisdiction")
    public ResponseEntity<ApiResponse<List<SystemConfigResponse>>> getSystemConfig(
            @Parameter(description = "Jurisdiction ID (required)")
            @RequestParam Long jurisdictionId) {
        
        List<SystemConfigResponse> configs = systemConfigPublicService.getConfigsByJurisdiction(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(configs));
    }
}
