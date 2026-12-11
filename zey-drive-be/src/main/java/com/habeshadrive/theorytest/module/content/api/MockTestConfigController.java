package com.habeshadrive.theorytest.module.content.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.content.dto.response.MockTestConfigResponse;
import com.habeshadrive.theorytest.module.content.service.MockTestConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/mock-test-config")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Mock Test Configuration", description = "Mock test configuration endpoints")
public class MockTestConfigController {

    private final MockTestConfigService mockTestConfigService;
    private final SecurityUtils securityUtils;

    @GetMapping("/jurisdiction/{jurisdictionId}/licence-category/{licenceCategoryId}")
    @Operation(summary = "Get mock test configuration by jurisdiction and licence category",
            description = "Get active mock test configuration for a specific jurisdiction and licence category. Requires authentication.")
    public ResponseEntity<ApiResponse<MockTestConfigResponse>> getConfigByJurisdictionAndLicenceCategory(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long jurisdictionId,
            @Parameter(description = "Licence Category ID")
            @PathVariable Long licenceCategoryId) {

        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        MockTestConfigResponse response = mockTestConfigService.getConfigByJurisdictionAndLicenceCategory(userId, jurisdictionId, licenceCategoryId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
