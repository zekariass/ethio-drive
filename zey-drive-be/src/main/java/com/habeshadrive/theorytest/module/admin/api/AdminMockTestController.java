package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateMockTestAdminRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateMockTestStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.MockTestAdminResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminMockTestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/mock-tests")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Mock Test Management", description = "Administrative mock test management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminMockTestController {

    private final AdminMockTestService adminMockTestService;

    @GetMapping
    @Operation(summary = "List all mock tests with filters",
            description = "Get paginated list of all mock tests with optional filters")
    public ResponseEntity<ApiResponse<Page<MockTestAdminResponse>>> listMockTests(
            @Parameter(description = "Filter by user ID")
            @RequestParam(required = false) UUID userId,
            @Parameter(description = "Filter by jurisdiction ID")
            @RequestParam(required = false) Long jurisdictionId,
            @Parameter(description = "Filter by licence category ID")
            @RequestParam(required = false) Long licenceCategoryId,
            @Parameter(description = "Filter by status (in_progress, completed, abandoned)")
            @RequestParam(required = false) String status,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(required = false, defaultValue = "0") int page,
            @Parameter(description = "Page size")
            @RequestParam(required = false, defaultValue = "20") int size,
            @Parameter(description = "Sort field")
            @RequestParam(required = false, defaultValue = "createdAt") String sortBy,
            @Parameter(description = "Sort direction (asc, desc)")
            @RequestParam(required = false, defaultValue = "desc") String sortDir) {

        Page<MockTestAdminResponse> response = adminMockTestService.listAllMockTests(
                userId, jurisdictionId, licenceCategoryId, status, page, size, sortBy, sortDir);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get mock test details",
            description = "Get detailed information about a specific mock test")
    public ResponseEntity<ApiResponse<MockTestAdminResponse>> getMockTestDetails(
            @Parameter(description = "Mock test ID")
            @PathVariable Long id) {

        MockTestAdminResponse response = adminMockTestService.getMockTestById(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update mock test status",
            description = "Update the status of a mock test (in_progress, completed, abandoned)")
    public ResponseEntity<ApiResponse<MockTestAdminResponse>> updateMockTestStatus(
            @Parameter(description = "Mock test ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateMockTestStatusRequest request) {

        MockTestAdminResponse response = adminMockTestService.updateMockTestStatus(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete mock test",
            description = "Permanently delete a mock test and all associated data")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteMockTest(
            @Parameter(description = "Mock test ID")
            @PathVariable Long id) {

        adminMockTestService.deleteMockTest(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
