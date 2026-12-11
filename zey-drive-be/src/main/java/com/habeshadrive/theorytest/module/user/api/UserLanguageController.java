package com.habeshadrive.theorytest.module.user.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.user.dto.request.CreateUserLanguageRequest;
import com.habeshadrive.theorytest.module.user.dto.request.CreateUserLanguagesRequest;
import com.habeshadrive.theorytest.module.user.dto.response.UserLanguageResponse;
import com.habeshadrive.theorytest.module.user.service.UserLanguageService;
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
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/user/languages")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "User - Languages", description = "User language preference management endpoints")
@PreAuthorize("isAuthenticated()")
public class UserLanguageController {

    private final UserLanguageService userLanguageService;
    private final SecurityUtils securityUtils;

    @PostMapping
    @Operation(summary = "Create user language preference", description = "Add a language preference for the authenticated user")
    public ResponseEntity<ApiResponse<UserLanguageResponse>> createUserLanguage(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreateUserLanguageRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserLanguageResponse response = userLanguageService.createUserLanguage(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @PostMapping("/bulk")
    @Operation(summary = "Create multiple user language preferences", description = "Add multiple language preferences for the authenticated user at once")
    public ResponseEntity<ApiResponse<List<UserLanguageResponse>>> createUserLanguages(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreateUserLanguagesRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<UserLanguageResponse> response = userLanguageService.createUserLanguages(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping
    @Operation(summary = "Get user languages (paginated)", description = "Get all language preferences for the authenticated user with pagination")
    public ResponseEntity<ApiResponse<PageResponse<UserLanguageResponse>>> getUserLanguages(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Page number") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size") @RequestParam(defaultValue = "20") int size) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        PageResponse<UserLanguageResponse> response = userLanguageService.getUserLanguages(userId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/list")
    @Operation(summary = "Get user languages (list)", description = "Get all language preferences for the authenticated user as a list")
    public ResponseEntity<ApiResponse<List<UserLanguageResponse>>> getUserLanguagesList(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<UserLanguageResponse> response = userLanguageService.getUserLanguagesList(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/jurisdiction/{jurisdictionId}")
    @Operation(summary = "Get user languages by jurisdiction", description = "Get language preferences for a specific jurisdiction")
    public ResponseEntity<ApiResponse<List<UserLanguageResponse>>> getUserLanguagesByJurisdiction(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Jurisdiction ID") @PathVariable Long jurisdictionId) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<UserLanguageResponse> response = userLanguageService
                .getUserLanguagesByJurisdiction(userId, jurisdictionId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get user language by ID", description = "Get detailed information about a specific user language preference")
    public ResponseEntity<ApiResponse<UserLanguageResponse>> getUserLanguageById(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "User Language ID") @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserLanguageResponse response = userLanguageService.getUserLanguageById(userId, id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete user language preference", description = "Remove a language preference for the authenticated user")
    public ResponseEntity<ApiResponse<Void>> deleteUserLanguage(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "User Language ID") @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userLanguageService.deleteUserLanguage(userId, id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
