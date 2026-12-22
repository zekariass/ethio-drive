package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.module.admin.dto.request.CreateLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateLanguageRequest;
import com.habeshadrive.theorytest.module.admin.service.AdminLanguageService;
import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Slf4j
@RestController
@RequestMapping("/api/v1/admin/languages")
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Language Management", description = "Admin endpoints for managing languages")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLanguageController {
    
    private final AdminLanguageService adminLanguageService;
    
    @PostMapping
    @Operation(summary = "Create a new language", description = "Create a new language with code, name, and optional flag URL")
    public ResponseEntity<LanguageResponse> createLanguage(@Valid @RequestBody CreateLanguageRequest request) {
        log.info("Admin creating language: {}", request.getCode());
        LanguageResponse response = adminLanguageService.createLanguage(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
    
    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping
    @Operation(summary = "Get all languages (paginated)", description = "Get all languages with pagination support")
    public ResponseEntity<Page<LanguageResponse>> getAllLanguages(
            @RequestParam(required = false) Boolean includeDeleted,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "ASC") String sortDirection) {
        
        log.info("Admin fetching all languages, page: {}, size: {}", page, size);
        
        Sort.Direction direction = Sort.Direction.fromString(sortDirection);
        Pageable pageable = PageRequest.of(page, size, Sort.by(direction, sortBy));
        
        Page<LanguageResponse> languages = adminLanguageService.getAllLanguages(includeDeleted, pageable);
        return ResponseEntity.ok(languages);
    }
    
    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/list")
    @Operation(summary = "Get all languages (list)", description = "Get all languages as a list without pagination")
    public ResponseEntity<List<LanguageResponse>> getAllLanguagesList(
            @RequestParam(required = false) Boolean includeDeleted) {
        
        log.info("Admin fetching all languages list");
        List<LanguageResponse> languages = adminLanguageService.getAllLanguagesList(includeDeleted);
        return ResponseEntity.ok(languages);
    }
    
    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/{id}")
    @Operation(summary = "Get language by ID", description = "Get a specific language by its ID")
    public ResponseEntity<LanguageResponse> getLanguageById(@PathVariable Long id) {
        log.info("Admin fetching language by ID: {}", id);
        LanguageResponse response = adminLanguageService.getLanguageById(id);
        return ResponseEntity.ok(response);
    }
    
    @PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
    @GetMapping("/code/{code}")
    @Operation(summary = "Get language by code", description = "Get a specific language by its ISO code")
    public ResponseEntity<LanguageResponse> getLanguageByCode(@PathVariable String code) {
        log.info("Admin fetching language by code: {}", code);
        LanguageResponse response = adminLanguageService.getLanguageByCode(code);
        return ResponseEntity.ok(response);
    }
    
    @PatchMapping("/{id}")
    @Operation(summary = "Update language", description = "Update language name and/or flag URL")
    public ResponseEntity<LanguageResponse> updateLanguage(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLanguageRequest request) {
        
        log.info("Admin updating language: {}", id);
        LanguageResponse response = adminLanguageService.updateLanguage(id, request);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete language", description = "Soft delete a language (can be restored later)")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteLanguage(@PathVariable Long id) {
        log.info("Admin soft deleting language: {}", id);
        adminLanguageService.deleteLanguage(id);
        return ResponseEntity.noContent().build();
    }
    
    @PostMapping("/{id}/restore")
    @Operation(summary = "Restore deleted language", description = "Restore a soft-deleted language")
    public ResponseEntity<LanguageResponse> restoreLanguage(@PathVariable Long id) {
        log.info("Admin restoring language: {}", id);
        LanguageResponse response = adminLanguageService.restoreLanguage(id);
        return ResponseEntity.ok(response);
    }
    
    @DeleteMapping("/{id}/permanent")
    @Operation(summary = "Permanently delete language", description = "Permanently delete a language (cannot be restored)")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> permanentlyDeleteLanguage(@PathVariable Long id) {
        log.info("Admin permanently deleting language: {}", id);
        adminLanguageService.permanentlyDeleteLanguage(id);
        return ResponseEntity.noContent().build();
    }
}
