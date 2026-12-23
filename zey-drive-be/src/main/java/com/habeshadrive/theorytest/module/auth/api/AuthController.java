package com.habeshadrive.theorytest.module.auth.api;

import com.habeshadrive.theorytest.module.auth.dto.request.RequestEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.VerifyEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.EmailCodeResponse;
import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.auth.dto.request.*;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.auth.dto.response.PhoneOtpResponse;
import com.habeshadrive.theorytest.module.auth.service.AuthService;
import com.habeshadrive.theorytest.module.auth.service.PhoneOtpService;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "User authentication endpoints")
public class AuthController {

    private final AuthService authService;
    private final PhoneOtpService phoneOtpService;
    private final com.habeshadrive.theorytest.module.auth.service.EmailOtpService emailOtpService;
    private final com.habeshadrive.theorytest.module.auth.service.AuthMethodsService authMethodsService;
    private final JwtTokenProvider jwtTokenProvider;
    private final SecurityUtils securityUtils;

    @PostMapping("/register")
    @Operation(summary = "Register new user")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response));
    }

    @PostMapping("/login")
    @Operation(summary = "Login user")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh access token")
    public ResponseEntity<ApiResponse<AuthResponse>> refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        AuthResponse response = authService.refreshToken(request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout user")
    public ResponseEntity<ApiResponse<Void>> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        // An access token that expired a moment ago still names its session, so it is accepted here:
        // logging out only ends that session. Anything else (no token, bad signature, a refresh token)
        // changes nothing, and logout still answers success so the client can clear its own state.
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            var claims = jwtTokenProvider.claimsAllowExpired(authHeader.substring(7));
            if (claims != null && JwtTokenProvider.TYPE_ACCESS.equals(JwtTokenProvider.typeOf(claims))) {
                authService.logout(java.util.UUID.fromString(claims.getSubject()), claims.get(JwtTokenProvider.SESSION_CLAIM, String.class));
            }
        }
        return ResponseEntity.ok(ApiResponse.success(null, "Successfully logged out"));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request password reset")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(null,
                "If an account exists with this email, a password reset link has been sent."));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.getToken(), request.getNewPassword());
        return ResponseEntity.ok(ApiResponse.success(null,
                "Password successfully reset. Please login with your new password."));
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Verify email address")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request.getToken());
        return ResponseEntity.ok(ApiResponse.success(null, "Email successfully verified"));
    }

    @PutMapping("/change-password")
    @Operation(summary = "Change password", description = "Change password for the currently authenticated user. Requires valid current password.")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody ChangePasswordRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        authService.changePassword(userId, request, jwtTokenProvider.getSessionIdFromHeader(authHeader));
        return ResponseEntity.ok(ApiResponse.success(null, "Password changed successfully"));
    }

    // ========== Sign-in methods ==========

    @GetMapping("/methods")
    @Operation(summary = "Enabled sign-in methods",
            description = "Which sign-in methods learners can use (phone, google, apple, email, guest). Clients show only these.")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> authMethods() {
        return ResponseEntity.ok(ApiResponse.success(
                authMethodsService.publicView((int) phoneOtpService.getResendCooldownSeconds())));
    }

    // ========== Guest Authentication ==========

    @PostMapping("/guest")
    @Operation(summary = "Create guest session", description = "Creates a guest user and returns JWT tokens. No email or password required.")
    public ResponseEntity<ApiResponse<AuthResponse>> guestLogin(@Valid @RequestBody GuestAuthRequest request) {
        AuthResponse response = authService.guestLogin(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response));
    }

    // ========== Google Authentication ==========

    @PostMapping("/google")
    @Operation(summary = "Google Sign-In", description = "Authenticate with Google ID token. If the caller is an authenticated guest, the guest account is upgraded.")
    public ResponseEntity<ApiResponse<AuthResponse>> googleLogin(
            @Valid @RequestBody SocialAuthRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID currentUserId = extractCurrentUserId(userDetails);
        AuthResponse response = authService.googleLogin(request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ========== Apple Authentication ==========

    @PostMapping("/apple")
    @Operation(summary = "Apple Sign-In", description = "Authenticate with Apple identity token. If the caller is an authenticated guest, the guest account is upgraded.")
    public ResponseEntity<ApiResponse<AuthResponse>> appleLogin(
            @Valid @RequestBody SocialAuthRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID currentUserId = extractCurrentUserId(userDetails);
        AuthResponse response = authService.appleLogin(request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ========== Phone OTP Authentication ==========

    @PostMapping("/phone/request-otp")
    @Operation(summary = "Request phone OTP", description = "Send a 6-digit OTP to an Ethiopian phone number for sign-in.")
    public ResponseEntity<ApiResponse<PhoneOtpResponse>> requestPhoneOtp(
            @Valid @RequestBody RequestOtpRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        PhoneOtpResponse response = phoneOtpService.requestOtp(request, clientIp);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/phone/verify-otp")
    @Operation(summary = "Verify phone OTP", description = "Verify the OTP and authenticate or create a user via Ethiopian phone number.")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyPhoneOtp(
            @Valid @RequestBody VerifyOtpRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        // A signed-in guest (valid bearer token) is upgraded to the phone account, keeping its progress.
        // The JWT filter skips /auth/**, and a stale token must not block sign-in, so it is read here.
        AuthResponse response = phoneOtpService.verifyOtp(request, optionalUserId(authHeader));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ========== Email code Authentication ==========

    @PostMapping("/email/request-code")
    @Operation(summary = "Request email sign-in code",
            description = "Send a 6-digit sign-in code by email. For a store-review account the answer is method=password and nothing is sent.")
    public ResponseEntity<ApiResponse<EmailCodeResponse>> requestEmailCode(
            @Valid @RequestBody RequestEmailCodeRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest) {
        EmailCodeResponse response = emailOtpService.requestCode(request, getClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/email/verify-code")
    @Operation(summary = "Verify email sign-in code",
            description = "Verify the code and sign in, or create the account, by email.")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyEmailCode(
            @Valid @RequestBody VerifyEmailCodeRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        // Same as phone: a signed-in guest (valid bearer token) is upgraded, keeping its progress.
        AuthResponse response = emailOtpService.verifyCode(request, optionalUserId(authHeader));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    // ========== Guest Account Upgrade ==========

    @PostMapping("/upgrade")
    @Operation(summary = "Upgrade guest account", description = "Upgrade a guest account to a full account using email, Google, or Apple. Requires guest JWT in Authorization header.")
    public ResponseEntity<ApiResponse<AuthResponse>> upgradeGuestAccount(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody GuestUpgradeRequest request) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        AuthResponse response = authService.upgradeGuestAccount(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    private UUID optionalUserId(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) return null;
        String token = authHeader.substring(7);
        try {
            return jwtTokenProvider.validateToken(token) && jwtTokenProvider.isAccessToken(token)
                    ? jwtTokenProvider.getUserIdFromToken(token) : null;
        } catch (Exception e) {
            return null;
        }
    }

    private UUID extractCurrentUserId(UserDetails userDetails) {
        if (userDetails == null) {
            return null;
        }
        try {
            return UUID.fromString(userDetails.getUsername());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private String getClientIp(jakarta.servlet.http.HttpServletRequest request) {
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader == null || xfHeader.isBlank()) {
            return request.getRemoteAddr();
        }
        return xfHeader.split(",")[0].trim();
    }
}
