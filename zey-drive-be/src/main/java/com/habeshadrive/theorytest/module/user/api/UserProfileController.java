package com.habeshadrive.theorytest.module.user.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.user.dto.request.AddJurisdictionRequest;
import com.habeshadrive.theorytest.module.user.dto.request.ChangePasswordRequest;
import com.habeshadrive.theorytest.module.user.dto.request.UpdateProfileRequest;
import com.habeshadrive.theorytest.module.user.dto.request.UpdateSettingRequest;
import com.habeshadrive.theorytest.module.user.dto.response.UserJurisdictionResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserProfileResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserSettingResponse;
import com.habeshadrive.theorytest.module.user.service.UserProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "User Profile", description = "User profile and settings management")
public class UserProfileController {
    
    private final UserProfileService userProfileService;
    private final SecurityUtils securityUtils;
    private final com.habeshadrive.theorytest.security.jwt.JwtTokenProvider jwtTokenProvider;
    
    @GetMapping
    @Operation(summary = "Get current user profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getUserProfile(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserProfileResponse response = userProfileService.getUserProfile(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping
    @Operation(summary = "Update user profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateProfile(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody UpdateProfileRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserProfileResponse response = userProfileService.updateProfile(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/password")
    @Operation(summary = "Change password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody ChangePasswordRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userProfileService.changePassword(userId, request, jwtTokenProvider.getSessionIdFromHeader(authHeader));
        return ResponseEntity.ok(ApiResponse.success(null, "Password successfully changed"));
    }
    
    @DeleteMapping
    @Operation(summary = "Deactivate account")
    public ResponseEntity<ApiResponse<Void>> deactivateAccount(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userProfileService.deactivateAccount(userId);
        return ResponseEntity.ok(ApiResponse.success(null, "Account successfully deactivated"));
    }
    
    @GetMapping("/jurisdictions")
    @Operation(summary = "Get user jurisdictions")
    public ResponseEntity<ApiResponse<List<UserJurisdictionResponse>>> getUserJurisdictions(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<UserJurisdictionResponse> response = userProfileService.getUserJurisdictions(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PostMapping("/jurisdictions")
    @Operation(summary = "Add jurisdiction to user")
    public ResponseEntity<ApiResponse<UserJurisdictionResponse>> addJurisdiction(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody AddJurisdictionRequest request) {
        log.info(">>>>>>>>>>>> Adding jurisdiction to user with ID: {}", securityUtils.getUserIdFromUserDetails(userDetails));
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserJurisdictionResponse response = userProfileService.addJurisdiction(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PatchMapping("/jurisdictions/{id}/activate")
    @Operation(summary = "Activate jurisdiction")
    public ResponseEntity<ApiResponse<Void>> activateJurisdiction(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userProfileService.activateJurisdiction(userId, id);
        return ResponseEntity.ok(ApiResponse.success(null, "Jurisdiction activated"));
    }
    
    @DeleteMapping("/jurisdictions/{id}")
    @Operation(summary = "Remove jurisdiction")
    public ResponseEntity<ApiResponse<Void>> removeJurisdiction(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long id) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userProfileService.removeJurisdiction(userId, id);
        return ResponseEntity.ok(ApiResponse.success(null, "Jurisdiction removed"));
    }
    
    @GetMapping("/settings")
    @Operation(summary = "Get all user settings")
    public ResponseEntity<ApiResponse<List<UserSettingResponse>>> getUserSettings(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        List<UserSettingResponse> response = userProfileService.getUserSettings(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @PutMapping("/settings/{name}")
    @Operation(summary = "Update setting")
    public ResponseEntity<ApiResponse<UserSettingResponse>> updateSetting(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String name,
            @Valid @RequestBody UpdateSettingRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        UserSettingResponse response = userProfileService.updateSetting(userId, name, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @DeleteMapping("/settings/{name}")
    @Operation(summary = "Delete setting")
    public ResponseEntity<ApiResponse<Void>> deleteSetting(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable String name) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        userProfileService.deleteSetting(userId, name);
        return ResponseEntity.ok(ApiResponse.success(null, "Setting deleted"));
    }
}