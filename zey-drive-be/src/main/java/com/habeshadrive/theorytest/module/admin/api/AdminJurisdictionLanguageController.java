package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateJurisdictionLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateJurisdictionLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.JurisdictionLanguageResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminJurisdictionLanguageService;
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
@RequestMapping("/api/v1/admin/jurisdiction-languages")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Jurisdiction Languages", description = "Administrative jurisdiction language management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminJurisdictionLanguageController {

    private final AdminJurisdictionLanguageService adminJurisdictionLanguageService;

    @PostMapping
    @Operation(summary = "Create jurisdiction language", description = "Assign a language to a jurisdiction")
    public ResponseEntity<ApiResponse<JurisdictionLanguageResponse>> createJurisdictionLanguage(
            @Valid @RequestBody CreateJurisdictionLanguageRequest request) {
        JurisdictionLanguageResponse response = adminJurisdictionLanguageService.createJurisdictionLanguage(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/jurisdiction/{jurisdictionId}")
    @Operation(summary = "Get jurisdiction languages (paginated)", description = "Get all languages for a specific jurisdiction with pagination")
    public ResponseEntity<ApiResponse<PageResponse<JurisdictionLanguageResponse>>> getJurisdictionLanguages(
            @Parameter(description = "Jurisdiction ID") @PathVariable Long jurisdictionId,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        PageResponse<JurisdictionLanguageResponse> response = adminJurisdictionLanguageService
                .getJurisdictionLanguages(jurisdictionId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/jurisdiction/{jurisdictionId}/list")
    @Operation(summary = "Get jurisdiction languages (list)", description = "Get all languages for a specific jurisdiction as a list")
    public ResponseEntity<ApiResponse<List<JurisdictionLanguageResponse>>> getJurisdictionLanguagesList(
            @Parameter(description = "Jurisdiction ID") @PathVariable Long jurisdictionId) {
        List<JurisdictionLanguageResponse> response = adminJurisdictionLanguageService
                .getJurisdictionLanguagesList(jurisdictionId);
        log.info(">>>>>>>>>>>>>>>>>>>>>> Jurisdiction Languages: {}", response.get(0).getLanguage());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get jurisdiction language by ID", description = "Get detailed information about a specific jurisdiction language")
    public ResponseEntity<ApiResponse<JurisdictionLanguageResponse>> getJurisdictionLanguageById(
            @Parameter(description = "Jurisdiction Language ID") @PathVariable Long id) {
        JurisdictionLanguageResponse response = adminJurisdictionLanguageService.getJurisdictionLanguageById(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Update jurisdiction language", description = "Update jurisdiction language settings")
    public ResponseEntity<ApiResponse<JurisdictionLanguageResponse>> updateJurisdictionLanguage(
            @Parameter(description = "Jurisdiction Language ID") @PathVariable Long id,
            @Valid @RequestBody UpdateJurisdictionLanguageRequest request) {
        JurisdictionLanguageResponse response = adminJurisdictionLanguageService
                .updateJurisdictionLanguage(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete jurisdiction language", description = "Remove a language from a jurisdiction")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteJurisdictionLanguage(
            @Parameter(description = "Jurisdiction Language ID") @PathVariable Long id) {
        adminJurisdictionLanguageService.deleteJurisdictionLanguage(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
