package com.habeshadrive.theorytest.module.compliance.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.module.compliance.dto.response.CountryResponse;
import com.habeshadrive.theorytest.module.compliance.dto.response.JurisdictionResponse;
import com.habeshadrive.theorytest.module.compliance.service.ComplianceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Compliance", description = "Countries and jurisdictions management")
public class ComplianceController {
    
    private final ComplianceService complianceService;
    
    @GetMapping("/countries")
    @Operation(summary = "List all countries", description = "Get all countries with optional active filter")
    public ResponseEntity<ApiResponse<List<CountryResponse>>> getAllCountries(
            @Parameter(description = "Filter by active status")
            @RequestParam(required = false, defaultValue = "true") Boolean active) {
        List<CountryResponse> countries = complianceService.getAllCountries(active);
        return ResponseEntity.ok(ApiResponse.success(countries));
    }
    
    @GetMapping("/countries/{id}")
    @Operation(summary = "Get country by ID")
    public ResponseEntity<ApiResponse<CountryResponse>> getCountryById(@PathVariable Long id) {
        CountryResponse country = complianceService.getCountryById(id);
        return ResponseEntity.ok(ApiResponse.success(country));
    }
    
    @GetMapping("/countries/{countryId}/jurisdictions")
    @Operation(summary = "Get jurisdictions by country ID", 
               description = "Get all jurisdictions for a specific country with optional filters and pagination")
    public ResponseEntity<ApiResponse<PageResponse<JurisdictionResponse>>> getJurisdictionsByCountry(
            @Parameter(description = "Country ID")
            @PathVariable Long countryId,
            @Parameter(description = "Filter by active status")
            @RequestParam(required = false, defaultValue = "true") Boolean active,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(required = false, defaultValue = "0") int page,
            @Parameter(description = "Page size")
            @RequestParam(required = false, defaultValue = "20") int size) {
        
        Pageable pageable = PageRequest.of(page, size, Sort.by("name").ascending());
        Page<JurisdictionResponse> jurisdictions = complianceService.getJurisdictionsByCountry(countryId, active, pageable);
        
        PageResponse<JurisdictionResponse> response = PageResponse.<JurisdictionResponse>builder()
                .content(jurisdictions.getContent())
                .page(PageResponse.PageInfo.builder()
                        .number(jurisdictions.getNumber())
                        .size(jurisdictions.getSize())
                        .totalElements(jurisdictions.getTotalElements())
                        .totalPages(jurisdictions.getTotalPages())
                        .build())
                .build();
        
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/jurisdictions")
    @Operation(summary = "List jurisdictions", description = "Get jurisdictions with optional filters and pagination")
    public ResponseEntity<ApiResponse<PageResponse<JurisdictionResponse>>> getAllJurisdictions(
            @Parameter(description = "Filter by country ID")
            @RequestParam(required = false) Long countryId,
            @Parameter(description = "Filter by active status")
            @RequestParam(required = false, defaultValue = "true") Boolean active,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(required = false, defaultValue = "0") int page,
            @Parameter(description = "Page size")
            @RequestParam(required = false, defaultValue = "20") int size) {
        
        Pageable pageable = PageRequest.of(page, size, Sort.by("name").ascending());
        Page<JurisdictionResponse> jurisdictions = complianceService.getAllJurisdictions(countryId, active, pageable);
        
        PageResponse<JurisdictionResponse> response = PageResponse.<JurisdictionResponse>builder()
                .content(jurisdictions.getContent())
                .page(PageResponse.PageInfo.builder()
                        .number(jurisdictions.getNumber())
                        .size(jurisdictions.getSize())
                        .totalElements(jurisdictions.getTotalElements())
                        .totalPages(jurisdictions.getTotalPages())
                        .build())
                .build();
        
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/jurisdictions/{id}")
    @Operation(summary = "Get jurisdiction by ID")
    public ResponseEntity<ApiResponse<JurisdictionResponse>> getJurisdictionById(@PathVariable Long id) {
        JurisdictionResponse jurisdiction = complianceService.getJurisdictionById(id);
        return ResponseEntity.ok(ApiResponse.success(jurisdiction));
    }
    
    @GetMapping("/jurisdictions/{jurisdictionId}/languages")
    @Operation(summary = "Get languages for a jurisdiction", description = "Get all languages available for a specific jurisdiction")
    public ResponseEntity<ApiResponse<List<JurisdictionResponse.LanguageInfo>>> getJurisdictionLanguages(
            @Parameter(description = "Jurisdiction ID")
            @PathVariable Long jurisdictionId) {
        
        log.info("Fetching languages for jurisdiction: {}", jurisdictionId);
        List<JurisdictionResponse.LanguageInfo> languages = complianceService.getJurisdictionLanguages(jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(languages));
    }
}
