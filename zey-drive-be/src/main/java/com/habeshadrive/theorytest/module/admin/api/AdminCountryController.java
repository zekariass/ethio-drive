package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateCountryRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateCountryRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.CountryAdminResponse;
import com.habeshadrive.theorytest.module.admin.service.AdminCountryService;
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
@RequestMapping("/api/v1/admin/countries")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Country Management", description = "Administrative country management endpoints")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminCountryController {
    
    private final AdminCountryService adminCountryService;
    
    @PostMapping
    @Operation(summary = "Create country",
               description = "Create a new country")
    public ResponseEntity<ApiResponse<CountryAdminResponse>> createCountry(
            @Valid @RequestBody CreateCountryRequest request) {
        
        CountryAdminResponse response = adminCountryService.createCountry(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }
    
    @GetMapping
    @Operation(summary = "List all countries",
               description = "Get all countries including soft-deleted ones")
    public ResponseEntity<ApiResponse<List<CountryAdminResponse>>> listCountries() {
        
        List<CountryAdminResponse> response = adminCountryService.listAllCountries();
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/{id}")
    @Operation(summary = "Update country",
               description = "Update country details")
    public ResponseEntity<ApiResponse<CountryAdminResponse>> updateCountry(
            @Parameter(description = "Country ID")
            @PathVariable Long id,
            @Valid @RequestBody UpdateCountryRequest request) {
        
        CountryAdminResponse response = adminCountryService.updateCountry(id, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete country",
               description = "Soft delete a country (sets deletedAt timestamp)")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCountry(
            @Parameter(description = "Country ID")
            @PathVariable Long id) {
        
        adminCountryService.deleteCountry(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
