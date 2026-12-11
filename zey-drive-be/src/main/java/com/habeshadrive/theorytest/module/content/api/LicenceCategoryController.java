package com.habeshadrive.theorytest.module.content.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.content.dto.response.LicenceCategoryResponse;
import com.habeshadrive.theorytest.module.content.service.LicenceCategoryService;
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
@RequestMapping("/api/v1/content")
@RequiredArgsConstructor
//@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Content - Licence Categories", description = "Licence category endpoints for students")
public class LicenceCategoryController {
    
    private final LicenceCategoryService licenceCategoryService;
    
    @GetMapping("/jurisdictions/{jurisdictionId}/licence-categories")
    @Operation(summary = "Get licence categories by jurisdiction",
               description = "Get all licence categories available for a specific jurisdiction")
    public ResponseEntity<ApiResponse<List<LicenceCategoryResponse>>> getLicenceCategoriesByJurisdiction(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long jurisdictionId) {
        
        List<LicenceCategoryResponse> response = licenceCategoryService.getLicenceCategoriesByJurisdiction(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
