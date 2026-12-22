package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateLicenceCategoryRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateLicenceCategoryRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.LicenceCategoryDetailResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.LicenceCategoryResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.QuestionBasicResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminLicenceCategoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Licence categories (admin). Questions are no longer assigned to licence categories one by one:
 * availability comes from the question's topic scope (topic / parent topic licence categories).
 */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Licence Categories")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLicenceCategoryController {

    private final AdminLicenceCategoryService service;

    @PostMapping("/licence-categories")
    @Operation(summary = "Create licence category")
    public ResponseEntity<ApiResponse<LicenceCategoryResponse>> create(@Valid @RequestBody CreateLicenceCategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(service.createLicenceCategory(request)));
    }

    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/licence-categories")
    @Operation(summary = "List licence categories")
    public ResponseEntity<ApiResponse<Page<LicenceCategoryResponse>>> list(
            @RequestParam(required = false) Long jurisdictionId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(ApiResponse.success(service.listLicenceCategories(jurisdictionId, page, size)));
    }

    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/licence-categories/{id}")
    @Operation(summary = "Licence category details (questionIds = published questions available through topic scope)")
    public ResponseEntity<ApiResponse<LicenceCategoryDetailResponse>> get(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(service.getLicenceCategoryDetails(id)));
    }

    @PatchMapping("/licence-categories/{id}")
    @Operation(summary = "Update licence category")
    public ResponseEntity<ApiResponse<LicenceCategoryResponse>> update(@PathVariable Long id,
                                                                       @Valid @RequestBody UpdateLicenceCategoryRequest request) {
        return ResponseEntity.ok(ApiResponse.success(service.updateLicenceCategory(id, request)));
    }

    @DeleteMapping("/licence-categories/{id}")
    @Operation(summary = "Delete licence category")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        service.deleteLicenceCategory(id);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/licence-categories/{licenceCategoryId}/questions")
    @Operation(summary = "Published questions available for a licence category (topic scope), paged")
    public ResponseEntity<ApiResponse<Page<QuestionBasicResponse>>> questions(
            @PathVariable Long licenceCategoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.success(service.getPaginatedQuestionsByLicenceCategory(licenceCategoryId, page, size)));
    }
}
