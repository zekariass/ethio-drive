package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.AuthProvider;
import com.habeshadrive.theorytest.module.auth.dto.request.*;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.user.domain.UserLanguage;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.subscription.service.FreeUsageService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.domain.UserSettings;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habeshadrive.theorytest.module.auth.domain.GuestSession;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final UserJurisdictionRepository userJurisdictionRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;
    private final UserLanguageRepository userLanguageRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthenticationManager authenticationManager;
    private final EmailVerificationService emailVerificationService;
    private final AuthEmailService authEmailService;
    private final FreeUsageService freeUsageService;
    private final SocialTokenVerifierService socialTokenVerifierService;
    private final GuestSessionService guestSessionService;
    private final AuthMethodsService authMethodsService;
    private final RefreshSessionService refreshSessions;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        authMethodsService.requireEmailFor(null, request.getEmail());
        try {
            log.info("Starting registration for email: {}", request.getEmail());
            String normalizedEmail = request.getEmail().trim();

            // Look up active user by email (case-insensitive, with lock for race conditions)
            Optional<User> existingUserOpt = userRepository.findActiveByEmailIgnoreCaseForUpdate(normalizedEmail);

            if (existingUserOpt.isPresent()) {
                User existingUser = existingUserOpt.get();
                AuthProvider currentProvider = AuthProvider.fromValue(existingUser.getAuthProvider());

                // Already has email/password — conflict
                if (currentProvider.isPasswordEnabled()) {
                    throw new ConflictException("An account already exists with this email. Please sign in instead.");
                }

                // Guest user — follow existing guest conversion logic
                if (currentProvider.isGuest() || Boolean.TRUE.equals(existingUser.getIsGuest())) {
                    throw new ConflictException("An account already exists with this email. Please sign in instead.");
                }

                // Google-only user — link email/password to existing Google account
                if (currentProvider == AuthProvider.GOOGLE) {
                    return linkEmailPasswordToSocialAccount(existingUser, request, AuthProvider.EMAIL_GOOGLE);
                }

                // Apple-only user — link email/password to existing Apple account
                if (currentProvider == AuthProvider.APPLE) {
                    return linkEmailPasswordToSocialAccount(existingUser, request, AuthProvider.EMAIL_APPLE);
                }

                // Fallback — should not reach here
                throw new ConflictException("An account already exists with this email. Please sign in instead.");
            }

            // No active user exists — create new email user
            var jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                    .orElseThrow(() -> new BadRequestException("Invalid jurisdiction ID"));

            User user = User.builder()
                    .email(normalizedEmail)
                    .password(passwordEncoder.encode(request.getPassword()))
                    .fullName(request.getFullName())
                    .authProvider(AuthProvider.EMAIL.getValue())
                    .role("student")
                    .emailVerified(false)
                    .build();

            user = userRepository.save(user);
            log.info("User entity saved with ID: {}", user.getId());

            UserJurisdiction userJurisdiction = UserJurisdiction.builder()
                    .userId(user.getId())
                    .jurisdiction(jurisdiction)
                    .isActive(true)
                    .build();

            userJurisdictionRepository.save(userJurisdiction);
            log.info("User jurisdiction saved for user: {}", user.getId());

            createUserLanguages(user.getId(), request.getJurisdictionId(), request.getLanguageIds());
            log.info("User languages created for user: {}", user.getId());

            UserSettings languageSetting = UserSettings.builder()
                    .userId(user.getId())
                    .settingName("preferred_language")
                    .settingValue("en")
                    .build();
            userSettingsRepository.save(languageSetting);

            UserSettings notificationSetting = UserSettings.builder()
                    .userId(user.getId())
                    .settingName("notifications_enabled")
                    .settingValue("true")
                    .build();
            userSettingsRepository.save(notificationSetting);

            UserSettings soundSetting = UserSettings.builder()
                    .userId(user.getId())
                    .settingName("sound_enabled")
                    .settingValue("true")
                    .build();
            userSettingsRepository.save(soundSetting);
            log.info("User settings saved for user: {}", user.getId());

            freeUsageService.createUserFreeUsage(user.getId(), request.getJurisdictionId());
            log.info("Free usage record created for user: {}", user.getId());

            userRepository.flush();
            log.info("Database flush completed for user: {}", user.getId());

            String sessionId = refreshSessions.start(user.getId());
            String accessToken = jwtTokenProvider.generateAccessToken(
                    user.getId(), user.getEmail(), user.getRole(),
                    request.getJurisdictionId(), user.getEmailVerified(), "email", false, sessionId
            );
            String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), sessionId);
            log.info("JWT tokens generated for user: {}", user.getId());

            log.info("User registered successfully: {}", user.getEmail());

            String verificationToken = emailVerificationService.createEmailVerificationToken(user.getId());
            authEmailService.sendVerificationEmail(user.getEmail(), verificationToken);

            AuthResponse response = AuthResponse.builder()
                    .userId(user.getId())
                    .email(user.getEmail())
                    .fullName(user.getFullName())
                    .role(user.getRole())
                    .authProvider(user.getAuthProvider())
                    .guest(Boolean.TRUE.equals(user.getIsGuest()))
                    .emailVerified(user.getEmailVerified())
                    .activeJurisdictionId(request.getJurisdictionId())
                    .activeJurisdiction(buildJurisdictionInfo(jurisdiction))
                    .userLanguages(buildUserLanguages(user.getId()))
                    .accessToken(accessToken)
                    .refreshToken(refreshToken)
                    .message("Registration successful. Please check your email to verify your account.")
                    .build();

            log.info("Registration response built successfully for user: {}", user.getId());
            return response;

        } catch (Exception e) {
            log.error("Error during registration for email: {}", request.getEmail(), e);
            throw e;
        }
    }

    private AuthResponse linkEmailPasswordToSocialAccount(User existingUser, RegisterRequest request, AuthProvider linkedProvider) {
        requireActiveAccount(existingUser);
        log.info("Linking email/password to existing {} account for user: {}", existingUser.getAuthProvider(), existingUser.getId());

        existingUser.setPassword(passwordEncoder.encode(request.getPassword()));
        existingUser.setAuthProvider(linkedProvider.getValue());
        // Keep existing provider_id unchanged
        // Keep existing email_verified — never change true to false
        // Fill full_name only if currently null/empty
        if (existingUser.getFullName() == null || existingUser.getFullName().isBlank()) {
            existingUser.setFullName(request.getFullName());
        }
        // Fill email only if currently null/empty
        if (existingUser.getEmail() == null || existingUser.getEmail().isBlank()) {
            existingUser.setEmail(request.getEmail().trim());
        }

        userRepository.save(existingUser);
        userRepository.flush();

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(existingUser.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String sessionId = refreshSessions.start(existingUser.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                existingUser.getId(), existingUser.getEmail(), existingUser.getRole(),
                activeJurisdiction.getJurisdiction().getId(), existingUser.getEmailVerified(),
                existingUser.getAuthProvider(), false, sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(existingUser.getId(), sessionId);

        String message = linkedProvider == AuthProvider.EMAIL_GOOGLE
                ? "Your email login has been added to your existing Google account."
                : "Your email login has been added to your existing Apple account.";

        return AuthResponse.builder()
                .userId(existingUser.getId())
                .email(existingUser.getEmail())
                .fullName(existingUser.getFullName())
                .role(existingUser.getRole())
                .authProvider(existingUser.getAuthProvider())
                .guest(false)
                .emailVerified(existingUser.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(existingUser.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message(message)
                .build();
    }

    // Not read-only: a sign-in writes its session row (RefreshSessionService.start).
    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().trim();

        // Look up user first to check auth_provider before attempting password auth
        User user = userRepository.findActiveByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new UnauthorizedException("Invalid credentials"));

        AuthProvider currentProvider = AuthProvider.fromValue(user.getAuthProvider());

        // Only allow password login if the account has password enabled
        if (!currentProvider.isPasswordEnabled()) {
            if (currentProvider.isGoogleEnabled()) {
                throw new UnauthorizedException("This account uses Google Sign-In. Please sign in with Google.");
            }
            if (currentProvider.isAppleEnabled()) {
                throw new UnauthorizedException("This account uses Apple Sign-In. Please sign in with Apple.");
            }
            throw new UnauthorizedException("Invalid credentials");
        }

        // Password must not be null for password-enabled accounts
        if (user.getPassword() == null) {
            throw new UnauthorizedException("Invalid credentials");
        }

        // Authenticate with Spring Security
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword())
        );
        // Learner email sign-in can be switched off; staff keep email + password for the backoffice.
        authMethodsService.requireEmailFor(user.getRole(), user.getEmail());
        requireActiveAccount(user);

        // Get active jurisdiction
        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(user.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        // Generate tokens
        String sessionId = refreshSessions.start(user.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getRole(),
                activeJurisdiction.getJurisdiction().getId(), user.getEmailVerified(),
                user.getAuthProvider(), false, sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), sessionId);

        log.info("User logged in: {}", user.getEmail());

        return AuthResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(Boolean.TRUE.equals(user.getIsGuest()))
                .emailVerified(user.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(user.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .build();
    }

    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String token = request.getRefreshToken();
        boolean isValid = jwtTokenProvider.validateToken(token);

        UUID userId;
        if (isValid) {
            userId = jwtTokenProvider.getUserIdFromToken(token);
        } else {
            // Try to extract userId from potentially expired token
            userId = jwtTokenProvider.getUserIdFromExpiredToken(token);
            if (userId == null) {
                throw new UnauthorizedException("Invalid refresh token");
            }
        }
        // An access token must not be usable to mint new tokens.
        if (!jwtTokenProvider.isRefreshToken(token)) {
            throw new UnauthorizedException("Invalid refresh token");
        }

        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));
        requireActiveAccount(user);

        // For guest users — use guest session recovery
        if (Boolean.TRUE.equals(user.getIsGuest())) {
            return refreshGuestSession(user, token);
        }

        // For registered/upgraded users — require valid (non-expired) token
        if (!isValid) {
            throw new UnauthorizedException("Invalid refresh token");
        }

        // The sign-in session must still be active (not logged out, not revoked). Tokens issued before
        // sessions existed (2026-12-23) carry no session id: they move to a new session, so nobody is
        // signed out, unless the user's tokens were revoked after this one was issued (password reset or
        // change, deactivation, logout with an old token, guest upgrade). They all expire within 30 days
        // of the deploy, after which this fallback can go.
        String sessionId = jwtTokenProvider.getSessionId(token);
        if (sessionId == null) {
            if (!refreshSessions.tokenWithoutSessionAllowed(user.getId(), jwtTokenProvider.getIssuedAt(token))) {
                throw new UnauthorizedException("Invalid refresh token");
            }
            sessionId = refreshSessions.start(user.getId());
        } else if (!refreshSessions.renew(sessionId, user.getId())) {
            throw new UnauthorizedException("Invalid refresh token");
        }

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(user.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getRole(),
                activeJurisdiction.getJurisdiction().getId(), user.getEmailVerified(),
                user.getAuthProvider(), false, sessionId
        );
        String newRefreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), sessionId);

        return AuthResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(false)
                .emailVerified(user.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(user.getId()))
                .accessToken(accessToken)
                .refreshToken(newRefreshToken)
                .build();
    }

    private AuthResponse refreshGuestSession(User guestUser, String oldRefreshToken) {
        // Try exact token hash match first
        Optional<GuestSession> sessionOpt = guestSessionService.findValidSessionByTokenHash(oldRefreshToken);

        // Fallback: if the token is expired or rotated, find the latest active session for this guest user
        if (sessionOpt.isEmpty()) {
            log.info("Guest token hash lookup failed for user {}, falling back to latest active session", guestUser.getId());
            sessionOpt = guestSessionService.findLatestActiveSessionByUserId(guestUser.getId());
        }

        if (sessionOpt.isEmpty()) {
            throw new UnauthorizedException("Invalid or revoked guest session");
        }

        GuestSession session = sessionOpt.get();

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(guestUser.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String accessToken = jwtTokenProvider.generateAccessToken(
                guestUser.getId(), guestUser.getEmail(), guestUser.getRole(),
                activeJurisdiction.getJurisdiction().getId(), guestUser.getEmailVerified(),
                guestUser.getAuthProvider(), true
        );
        String newRefreshToken = jwtTokenProvider.generateRefreshToken(guestUser.getId());

        // Update guest session with new token hash and extended expiry
        guestSessionService.updateSessionToken(session, newRefreshToken);

        return AuthResponse.builder()
                .userId(guestUser.getId())
                .email(guestUser.getEmail())
                .fullName(guestUser.getFullName())
                .role(guestUser.getRole())
                .authProvider(guestUser.getAuthProvider())
                .guest(true)
                .emailVerified(guestUser.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(guestUser.getId()))
                .accessToken(accessToken)
                .refreshToken(newRefreshToken)
                .build();
    }

    private AuthResponse.JurisdictionInfo buildJurisdictionInfo(com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction jurisdiction) {
        return AuthResponse.JurisdictionInfo.builder()
                .id(jurisdiction.getId())
                .code(jurisdiction.getCode())
                .name(jurisdiction.getName())
                .country(AuthResponse.CountryInfo.builder()
                        .id(jurisdiction.getCountry().getId())
                        .code(jurisdiction.getCountry().getCountryCode())
                        .name(jurisdiction.getCountry().getName())
                        .flagUrl(jurisdiction.getCountry().getFlagUrl())
                        .mainLanguageCode(jurisdiction.getCountry().getMainLanguageCode())
                        .build())
                .build();
    }
    
    private List<AuthResponse.UserLanguageInfo> buildUserLanguages(UUID userId) {
        List<UserLanguage> userLanguages = userLanguageRepository.findByUserId(userId);
        return userLanguages.stream()
                .map(ul -> AuthResponse.UserLanguageInfo.builder()
                        .id(ul.getId())
                        .jurisdictionId(ul.getJurisdiction().getId())
                        .jurisdictionCode(ul.getJurisdiction().getCode())
                        .language(AuthResponse.LanguageInfo.builder()
                                .id(ul.getLanguage().getId())
                                .code(ul.getLanguage().getCode())
                                .name(ul.getLanguage().getName())
                                .nativeName(ul.getLanguage().getNativeName())
                                .displayName(ul.getLanguage().getNativeName())
                                .isSource(ul.getLanguage().getIsSource())
                                .isUiEnabled(ul.getLanguage().getIsUiEnabled())
                                .isContentEnabled(ul.getLanguage().getIsContentEnabled())
                                .sortOrder(ul.getLanguage().getSortOrder())
                                .build())
                        .build())
                .collect(java.util.stream.Collectors.toList());
    }
    
    private void createUserLanguages(UUID userId, Long jurisdictionId, List<Long> languageIds) {
        var user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        var jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(jurisdictionId)
                .orElseThrow(() -> new BadRequestException("Invalid jurisdiction ID"));
        
        List<JurisdictionLanguage> jurisdictionLanguages;
        
        if (languageIds == null || languageIds.isEmpty()) {
            // If no languages specified, add all active & public languages for the jurisdiction
            jurisdictionLanguages = jurisdictionLanguageRepository.findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(jurisdictionId);
            log.info("No languages specified, adding all {} active public jurisdiction languages", jurisdictionLanguages.size());
        } else {
            // If languages specified, validate and add only those
            Set<Long> requestedLanguageIds = new HashSet<>(languageIds);
            jurisdictionLanguages = jurisdictionLanguageRepository.findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(jurisdictionId).stream()
                    .filter(jl -> requestedLanguageIds.contains(jl.getLanguage().getId()))
                    .collect(java.util.stream.Collectors.toList());
            
            if (jurisdictionLanguages.size() != requestedLanguageIds.size()) {
                log.warn("Some requested languages are not available or public for jurisdiction {}", jurisdictionId);
            }
        }
        
        // Create UserLanguage records
        for (JurisdictionLanguage jl : jurisdictionLanguages) {
            UserLanguage userLanguage = UserLanguage.builder()
                    .user(user)
                    .jurisdiction(jurisdiction)
                    .language(jl.getLanguage())
                    .build();
            userLanguageRepository.save(userLanguage);
        }
        
        log.info("Created {} user language records for user {}", jurisdictionLanguages.size(), userId);
    }

    /**
     * Ends the sign-in session the access token belongs to, so its refresh token stops working. The access
     * token itself stays valid until it expires (at most 15 minutes). A token from before sessions existed
     * names no session: then the user's old tokens without a session end, and real sessions on other
     * devices stay signed in.
     */
    @Transactional
    public void logout(UUID userId, String sessionId) {
        if (sessionId != null) {
            refreshSessions.revoke(sessionId, userId);
        } else {
            refreshSessions.revokeTokensWithoutSession(userId);
        }
        log.info("User logged out: {}", userId);
    }

    @Transactional
    public void forgotPassword(String email) {
        // Find user by email (case-insensitive) and validate existence
        User user = userRepository.findActiveByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new ResourceNotFoundException("No account found with this email address"));
        authMethodsService.requireEmailFor(user.getRole());

        // Create reset token and send email
        String resetToken = emailVerificationService.createPasswordResetToken(user.getId());
        authEmailService.sendPasswordResetEmail(user.getEmail(), resetToken);
        
        log.info("Password reset email sent to: {}", email);
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        // Validate token and get user ID
        UUID userId = emailVerificationService.validatePasswordResetToken(token);

        // Get user (ensure not deleted)
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // Update password
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        // Whoever knew the old password may be signed in somewhere: end every session.
        refreshSessions.revokeAll(userId);

        // Mark token as used
        emailVerificationService.markPasswordResetTokenAsUsed(token);

        // Send confirmation email
        authEmailService.sendPasswordChangedEmail(user.getEmail());

        log.info("Password reset successfully for user: {}", user.getEmail());
    }

    /**
     * Changes the password. Every other sign-in session of the user ends (whoever knew the old password may
     * be signed in elsewhere); the session given, the caller's own, stays.
     */
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request, String currentSessionId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        // Guest users cannot change password
        if (Boolean.TRUE.equals(user.getIsGuest())) {
            throw new BadRequestException("Guest accounts do not have a password");
        }

        // Only password-enabled providers can change password
        AuthProvider currentProvider = AuthProvider.fromValue(user.getAuthProvider());
        if (!currentProvider.isPasswordEnabled()) {
            throw new BadRequestException("Password change is not available for " + user.getAuthProvider() + " accounts. Please use your social provider to manage authentication.");
        }

        // Verify the user has a password set
        if (user.getPassword() == null) {
            throw new BadRequestException("No password set for this account");
        }

        // Verify current password
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }

        // Prevent reuse of the same password
        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new BadRequestException("New password must be different from the current password");
        }

        // Update password
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        refreshSessions.revokeAllExcept(userId, currentSessionId);

        // Send confirmation email
        authEmailService.sendPasswordChangedEmail(user.getEmail());

        log.info("Password changed successfully for user: {}", userId);
    }

    @Transactional
    public void verifyEmail(String token) {
        emailVerificationService.verifyEmail(token);
    }

    // ========== Guest Authentication ==========

    @Transactional
    public AuthResponse guestLogin(GuestAuthRequest request) {
        authMethodsService.requireGuest();
        log.info("Creating guest user with jurisdictionId: {}", request.getJurisdictionId());

        var jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                .orElseThrow(() -> new BadRequestException("Invalid jurisdiction ID"));

        User user = User.builder()
                .authProvider(AuthProvider.GUEST.getValue())
                .isGuest(true)
                .role("student")
                .emailVerified(false)
                .build();

        user = userRepository.save(user);
        log.info("Guest user created with ID: {}", user.getId());

        setupUserJurisdictionAndSettings(user, jurisdiction, request.getJurisdictionId(), request.getLanguageIds());

        freeUsageService.createUserFreeUsage(user.getId(), request.getJurisdictionId());
        userRepository.flush();

        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), null, user.getRole(),
                request.getJurisdictionId(), false,
                AuthProvider.GUEST.getValue(), true
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());

        // Create guest session with hashed refresh token
        guestSessionService.createGuestSession(user.getId(), refreshToken);

        log.info("Guest user authenticated: {}", user.getId());

        return AuthResponse.builder()
                .userId(user.getId())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(true)
                .emailVerified(false)
                .activeJurisdictionId(request.getJurisdictionId())
                .activeJurisdiction(buildJurisdictionInfo(jurisdiction))
                .userLanguages(buildUserLanguages(user.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message("Guest session created successfully.")
                .build();
    }

    // ========== Google Authentication ==========

    @Transactional
    public AuthResponse googleLogin(SocialAuthRequest request, UUID currentUserId) {
        authMethodsService.requireGoogle();
        SocialTokenVerifierService.SocialUserInfo googleInfo = socialTokenVerifierService.verifyGoogleToken(request.getIdToken());
        return handleSocialLogin(AuthProvider.GOOGLE, googleInfo, request.getJurisdictionId(), request.getLanguageIds(), currentUserId);
    }

    // ========== Apple Authentication ==========

    @Transactional
    public AuthResponse appleLogin(SocialAuthRequest request, UUID currentUserId) {
        authMethodsService.requireApple();
        SocialTokenVerifierService.SocialUserInfo appleInfo = socialTokenVerifierService.verifyAppleToken(request.getIdToken());
        return handleSocialLogin(AuthProvider.APPLE, appleInfo, request.getJurisdictionId(), request.getLanguageIds(), currentUserId);
    }

    // ========== Phone sign-in (after the SMS code was verified) ==========

    /**
     * Signs in with a verified phone number:
     * <ul>
     *   <li>an account with this number exists: sign in to it (a guest caller is retired, as for Google/Apple);</li>
     *   <li>the caller is a guest: upgrade that guest, keeping its progress;</li>
     *   <li>otherwise: create the account (jurisdiction, languages, settings, free usage).</li>
     * </ul>
     */
    @Transactional
    public AuthResponse completePhoneSignIn(String canonicalPhone, Long jurisdictionId, List<Long> languageIds,
                                            UUID currentUserId) {
        Optional<User> existing = userRepository.findActiveByPhoneNumberForUpdate(canonicalPhone);
        User guest = null;
        if (currentUserId != null) {
            guest = userRepository.findByIdAndDeletedAtIsNull(currentUserId)
                    .filter(u -> Boolean.TRUE.equals(u.getIsGuest()))
                    .orElse(null);
        }

        User user;
        String message;
        if (existing.isPresent()) {
            user = existing.get();
            requireActiveAccount(user);
            if (guest != null && !guest.getId().equals(user.getId())) {
                guestSessionService.revokeAllSessions(guest.getId());
                guest.setDeletedAt(Instant.now());
                userRepository.save(guest);
                log.info("Guest {} signed in with phone of existing user {}; guest retired", guest.getId(), user.getId());
            }
            message = "Phone authentication successful.";
        } else if (guest != null) {
            user = guest;
            requireActiveAccount(user);
            user.setPhoneNumber(canonicalPhone);
            user.setAuthProvider(AuthProvider.PHONE.getValue());
            user.setIsGuest(false);
            userRepository.save(user);
            guestSessionService.revokeAllSessions(user.getId());
            log.info("Guest {} upgraded to a phone account", user.getId());
            message = "Account upgraded successfully.";
        } else {
            user = userRepository.save(User.builder()
                    .phoneNumber(canonicalPhone)
                    .authProvider(AuthProvider.PHONE.getValue())
                    .isGuest(false)
                    .role("student")
                    .emailVerified(false)
                    .build());
            log.info("New user {} created via phone sign-in", user.getId());
            message = "Account created successfully via phone.";
        }

        // Accounts created by the old phone flow had no jurisdiction; give every phone account one.
        if (userJurisdictionRepository.findByUserIdAndIsActiveTrue(user.getId()).isEmpty()) {
            var jurisdiction = resolveJurisdiction(jurisdictionId);
            setupUserJurisdictionAndSettings(user, jurisdiction, jurisdiction.getId(),
                    languageIds != null ? languageIds : List.of());
            freeUsageService.createUserFreeUsage(user.getId(), jurisdiction.getId());
        }
        userRepository.flush();

        AuthResponse response = buildSocialLoginResponse(user);
        response.setMessage(message);
        return response;
    }

    /**
     * Email-code sign-in (the code was checked by EmailOtpService): the account with this email,
     * else the calling guest upgraded, else a new student account. The code proves the learner owns
     * the address, so the email is marked verified. Staff accounts keep their password sign-in.
     */
    @Transactional
    public AuthResponse completeEmailSignIn(String email, Long jurisdictionId, List<Long> languageIds,
                                            UUID currentUserId) {
        Optional<User> existing = userRepository.findActiveByEmailIgnoreCaseForUpdate(email);
        User guest = null;
        if (currentUserId != null) {
            guest = userRepository.findByIdAndDeletedAtIsNull(currentUserId)
                    .filter(u -> Boolean.TRUE.equals(u.getIsGuest()))
                    .orElse(null);
        }

        User user;
        String message;
        if (existing.isPresent()) {
            user = existing.get();
            if (user.getRole() != null && AuthMethodsService.STAFF_ROLES.contains(user.getRole().toLowerCase())) {
                throw new BadRequestException("This account signs in with its password.");
            }
            requireActiveAccount(user);
            if (!Boolean.TRUE.equals(user.getEmailVerified())) {
                user.setEmailVerified(true);
                userRepository.save(user);
            }
            if (guest != null && !guest.getId().equals(user.getId())) {
                guestSessionService.revokeAllSessions(guest.getId());
                guest.setDeletedAt(Instant.now());
                userRepository.save(guest);
                log.info("Guest {} signed in with email of existing user {}; guest retired", guest.getId(), user.getId());
            }
            message = "Email authentication successful.";
        } else if (guest != null) {
            user = guest;
            requireActiveAccount(user);
            user.setEmail(email);
            user.setEmailVerified(true);
            user.setAuthProvider(AuthProvider.EMAIL.getValue());
            user.setIsGuest(false);
            userRepository.save(user);
            guestSessionService.revokeAllSessions(user.getId());
            log.info("Guest {} upgraded to an email account", user.getId());
            message = "Account upgraded successfully.";
        } else {
            user = userRepository.save(User.builder()
                    .email(email)
                    .authProvider(AuthProvider.EMAIL.getValue())
                    .isGuest(false)
                    .role("student")
                    .emailVerified(true)
                    .build());
            log.info("New user {} created via email-code sign-in", user.getId());
            message = "Account created successfully via email.";
        }

        if (userJurisdictionRepository.findByUserIdAndIsActiveTrue(user.getId()).isEmpty()) {
            var jurisdiction = resolveJurisdiction(jurisdictionId);
            setupUserJurisdictionAndSettings(user, jurisdiction, jurisdiction.getId(),
                    languageIds != null ? languageIds : List.of());
            freeUsageService.createUserFreeUsage(user.getId(), jurisdiction.getId());
        }
        userRepository.flush();

        AuthResponse response = buildSocialLoginResponse(user);
        response.setMessage(message);
        return response;
    }

    /** The requested jurisdiction, else Ethiopia (the default), else the first active one. */
    private com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction resolveJurisdiction(Long jurisdictionId) {
        if (jurisdictionId != null) {
            return jurisdictionRepository.findByIdAndDeletedAtIsNull(jurisdictionId)
                    .orElseThrow(() -> new BadRequestException("Invalid jurisdiction ID"));
        }
        return jurisdictionRepository.findByCodeAndDeletedAtIsNull("ET")
                .or(() -> jurisdictionRepository.findByActiveTrueAndDeletedAtIsNull().stream().findFirst())
                .orElseThrow(() -> new BadRequestException("No jurisdiction configured"));
    }

    // ========== Guest Upgrade ==========

    @Transactional
    public AuthResponse upgradeGuestAccount(UUID guestUserId, GuestUpgradeRequest request) {
        User guestUser = userRepository.findByIdAndDeletedAtIsNull(guestUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!Boolean.TRUE.equals(guestUser.getIsGuest())) {
            throw new BadRequestException("Only guest accounts can be upgraded");
        }

        AuthProvider targetProvider = AuthProvider.fromValue(request.getProvider());

        switch (targetProvider) {
            case EMAIL -> authMethodsService.requireEmail();
            case GOOGLE -> authMethodsService.requireGoogle();
            case APPLE -> authMethodsService.requireApple();
            default -> { }
        }

        switch (targetProvider) {
            case EMAIL -> {
                if (request.getEmail() == null || request.getEmail().isBlank()) {
                    throw new BadRequestException("Email is required for email upgrade");
                }
                Optional<User> existingEmailUser = userRepository.findActiveByEmailIgnoreCaseForUpdate(request.getEmail().trim());
                if (existingEmailUser.isPresent() && !existingEmailUser.get().getId().equals(guestUserId)) {
                    // Typing an address proves nothing: signing in as its owner here would hand any account
                    // (staff included) to whoever names its email. The guest has to sign in normally instead.
                    log.info("Guest {} upgrade refused: the email already belongs to user {}",
                            guestUserId, existingEmailUser.get().getId());
                    throw new ConflictException("An account with this email already exists. Please sign in instead.");
                }
                upgradeToEmail(guestUser, request);
            }
            case GOOGLE -> {
                if (request.getIdToken() == null || request.getIdToken().isBlank()) {
                    throw new BadRequestException("ID token is required for Google upgrade");
                }
                SocialTokenVerifierService.SocialUserInfo googleInfo = socialTokenVerifierService.verifyGoogleToken(request.getIdToken());
                // If an active account already exists with this Google identity, sign in as that user
                Optional<User> existingGoogleUser = userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(
                        googleInfo.getProviderId(), List.of(AuthProvider.GOOGLE.getValue(), AuthProvider.EMAIL_GOOGLE.getValue()));
                if (existingGoogleUser.isPresent() && !existingGoogleUser.get().getId().equals(guestUserId)) {
                    guestSessionService.revokeAllSessions(guestUserId);
                    guestUser.setDeletedAt(Instant.now());
                    userRepository.save(guestUser);
                    log.info("Guest {} upgrade: Google identity already belongs to user {}. Soft-deleted guest and signing in as existing user.",
                            guestUserId, existingGoogleUser.get().getId());
                    return buildSocialLoginResponse(existingGoogleUser.get());
                }
                upgradeToSocial(guestUser, AuthProvider.GOOGLE, googleInfo);
            }
            case APPLE -> {
                if (request.getIdToken() == null || request.getIdToken().isBlank()) {
                    throw new BadRequestException("ID token is required for Apple upgrade");
                }
                SocialTokenVerifierService.SocialUserInfo appleInfo = socialTokenVerifierService.verifyAppleToken(request.getIdToken());
                // If an active account already exists with this Apple identity, sign in as that user
                Optional<User> existingAppleUser = userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(
                        appleInfo.getProviderId(), List.of(AuthProvider.APPLE.getValue(), AuthProvider.EMAIL_APPLE.getValue()));
                if (existingAppleUser.isPresent() && !existingAppleUser.get().getId().equals(guestUserId)) {
                    guestSessionService.revokeAllSessions(guestUserId);
                    guestUser.setDeletedAt(Instant.now());
                    userRepository.save(guestUser);
                    log.info("Guest {} upgrade: Apple identity already belongs to user {}. Soft-deleted guest and signing in as existing user.",
                            guestUserId, existingAppleUser.get().getId());
                    return buildSocialLoginResponse(existingAppleUser.get());
                }
                upgradeToSocial(guestUser, AuthProvider.APPLE, appleInfo);
            }
            default -> throw new BadRequestException("Unsupported upgrade provider: " + request.getProvider());
        }

        if (request.getJurisdictionId() != null) {
            var existingJurisdiction = userJurisdictionRepository.findByUserIdAndIsActiveTrue(guestUser.getId());
            if (existingJurisdiction.isEmpty()) {
                var jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                        .orElseThrow(() -> new BadRequestException("Invalid jurisdiction ID"));
                setupUserJurisdictionAndSettings(guestUser, jurisdiction, request.getJurisdictionId(), request.getLanguageIds());
            }
        }

        // Revoke all guest sessions since user is no longer a guest. Its guest refresh tokens carry no
        // session id; without this they would pass as old registered tokens and start a session.
        guestSessionService.revokeAllSessions(guestUserId);
        refreshSessions.revokeTokensWithoutSession(guestUserId);

        userRepository.save(guestUser);
        userRepository.flush();

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(guestUser.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String sessionId = refreshSessions.start(guestUser.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                guestUser.getId(), guestUser.getEmail(), guestUser.getRole(),
                activeJurisdiction.getJurisdiction().getId(), guestUser.getEmailVerified(),
                guestUser.getAuthProvider(), false, sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(guestUser.getId(), sessionId);

        log.info("Guest account {} upgraded to {} provider", guestUser.getId(), guestUser.getAuthProvider());

        return AuthResponse.builder()
                .userId(guestUser.getId())
                .email(guestUser.getEmail())
                .fullName(guestUser.getFullName())
                .role(guestUser.getRole())
                .authProvider(guestUser.getAuthProvider())
                .guest(false)
                .emailVerified(guestUser.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(guestUser.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message("Account upgraded successfully.")
                .build();
    }

    // ========== Private Helpers for Multi-Auth ==========

    private AuthResponse handleSocialLogin(AuthProvider provider, SocialTokenVerifierService.SocialUserInfo socialInfo,
                                           Long jurisdictionId, List<Long> languageIds, UUID currentUserId) {
        // Determine which auth_provider values to search for this provider type
        List<String> providerValues = provider == AuthProvider.GOOGLE
                ? List.of(AuthProvider.GOOGLE.getValue(), AuthProvider.EMAIL_GOOGLE.getValue())
                : List.of(AuthProvider.APPLE.getValue(), AuthProvider.EMAIL_APPLE.getValue());

        // Step 1: Search active user by provider_id
        Optional<User> byProviderId = userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(
                socialInfo.getProviderId(), providerValues);

        if (byProviderId.isPresent()) {
            User user = byProviderId.get();
            // Optionally update full_name if null/empty
            boolean updated = false;
            if ((user.getFullName() == null || user.getFullName().isBlank()) && socialInfo.getFullName() != null) {
                user.setFullName(socialInfo.getFullName());
                updated = true;
            }
            // Optionally set email_verified = true if social provider confirms
            if (socialInfo.isEmailVerified() && !Boolean.TRUE.equals(user.getEmailVerified())) {
                user.setEmailVerified(true);
                updated = true;
            }
            // Fill email if null/empty
            if ((user.getEmail() == null || user.getEmail().isBlank()) && socialInfo.getEmail() != null && !socialInfo.getEmail().isBlank()) {
                user.setEmail(socialInfo.getEmail());
                updated = true;
            }
            if (updated) {
                userRepository.save(user);
            }
            return buildSocialLoginResponse(user);
        }

        // Step 2: Check if current user is a guest — upgrade instead of creating new
        if (currentUserId != null) {
            var currentUser = userRepository.findByIdAndDeletedAtIsNull(currentUserId);
            if (currentUser.isPresent() && Boolean.TRUE.equals(currentUser.get().getIsGuest())) {
                User guestUser = currentUser.get();

                // Check if the social identity already belongs to another active user
                var existingSocialUser = userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(
                        socialInfo.getProviderId(), providerValues);
                if (existingSocialUser.isPresent() && !existingSocialUser.get().getId().equals(guestUser.getId())) {
                    guestSessionService.revokeAllSessions(currentUserId);
                    log.info("Guest {} social login: {} identity already belongs to user {}. Signing in as existing user.",
                            currentUserId, provider, existingSocialUser.get().getId());
                    return buildSocialLoginResponse(existingSocialUser.get());
                }

                upgradeToSocial(guestUser, provider, socialInfo);
                userRepository.save(guestUser);
                userRepository.flush();
                return buildSocialLoginResponse(guestUser);
            }
        }

        // Step 3: Search active user by email (if email is available)
        if (socialInfo.getEmail() != null && !socialInfo.getEmail().isBlank()) {
            Optional<User> byEmail = userRepository.findActiveByEmailIgnoreCaseForUpdate(socialInfo.getEmail());

            if (byEmail.isPresent()) {
                User existingUser = byEmail.get();
                AuthProvider currentProvider = AuthProvider.fromValue(existingUser.getAuthProvider());

                // Check for guest
                if (currentProvider.isGuest() || Boolean.TRUE.equals(existingUser.getIsGuest())) {
                    throw new ConflictException("An account already exists with this email. Please sign in with your existing account method.");
                }

                if (provider == AuthProvider.GOOGLE) {
                    return handleGoogleLinkingByEmail(existingUser, currentProvider, socialInfo);
                } else {
                    return handleAppleLinkingByEmail(existingUser, currentProvider, socialInfo);
                }
            }
        } else if (provider == AuthProvider.APPLE) {
            // Apple login without email and no existing provider_id
            throw new BadRequestException("Apple Sign-In did not provide an email. Please ensure you share your email with the app.");
        }

        // Step 4: No existing user found — create new social user. Like phone sign-in, a missing
        // jurisdiction means the default one (Ethiopia): the web "Sign in" page has no country picker,
        // and one Google button must both sign in and sign up.
        var jurisdiction = resolveJurisdiction(jurisdictionId);

        User user = User.builder()
                .email(socialInfo.getEmail())
                .fullName(socialInfo.getFullName())
                .authProvider(provider.getValue())
                .providerId(socialInfo.getProviderId())
                .isGuest(false)
                .role("student")
                .emailVerified(socialInfo.isEmailVerified())
                .build();

        user = userRepository.save(user);
        log.info("{} user created with ID: {}", provider, user.getId());

        setupUserJurisdictionAndSettings(user, jurisdiction, jurisdiction.getId(), languageIds);
        freeUsageService.createUserFreeUsage(user.getId(), jurisdiction.getId());
        userRepository.flush();

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(user.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String sessionId = refreshSessions.start(user.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getRole(),
                activeJurisdiction.getJurisdiction().getId(), user.getEmailVerified(),
                user.getAuthProvider(), false, sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), sessionId);

        return AuthResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(false)
                .emailVerified(user.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(user.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message("Account created successfully via " + provider.getValue() + ".")
                .build();
    }

    private AuthResponse handleGoogleLinkingByEmail(User existingUser, AuthProvider currentProvider,
                                                     SocialTokenVerifierService.SocialUserInfo socialInfo) {
        // Active email-only user — link Google
        if (currentProvider == AuthProvider.EMAIL) {
            return linkSocialToEmailAccount(existingUser, AuthProvider.EMAIL_GOOGLE, socialInfo);
        }

        // email_google user — check provider_id
        if (currentProvider == AuthProvider.EMAIL_GOOGLE) {
            if (existingUser.getProviderId() == null) {
                existingUser.setProviderId(socialInfo.getProviderId());
                if (socialInfo.isEmailVerified()) {
                    existingUser.setEmailVerified(true);
                }
                userRepository.save(existingUser);
                return buildSocialLoginResponse(existingUser);
            }
            if (existingUser.getProviderId().equals(socialInfo.getProviderId())) {
                return buildSocialLoginResponse(existingUser);
            }
            throw new ConflictException("A security conflict occurred. The Google account does not match the one previously linked.");
        }

        // google user with same email but different provider_id
        if (currentProvider == AuthProvider.GOOGLE) {
            throw new ConflictException("A security conflict occurred. A different Google account is already associated with this email.");
        }

        // Apple or email_apple — conflict, cannot link Google to Apple
        if (currentProvider.isAppleEnabled()) {
            throw new ConflictException("An account already exists with this email using Apple Sign-In. Please sign in with Apple or use your existing account method.");
        }

        throw new ConflictException("An account already exists with this email. Please sign in with your existing account method.");
    }

    private AuthResponse handleAppleLinkingByEmail(User existingUser, AuthProvider currentProvider,
                                                    SocialTokenVerifierService.SocialUserInfo socialInfo) {
        // Active email-only user — link Apple
        if (currentProvider == AuthProvider.EMAIL) {
            return linkSocialToEmailAccount(existingUser, AuthProvider.EMAIL_APPLE, socialInfo);
        }

        // email_apple user — check provider_id
        if (currentProvider == AuthProvider.EMAIL_APPLE) {
            if (existingUser.getProviderId() == null) {
                existingUser.setProviderId(socialInfo.getProviderId());
                if (socialInfo.isEmailVerified()) {
                    existingUser.setEmailVerified(true);
                }
                userRepository.save(existingUser);
                return buildSocialLoginResponse(existingUser);
            }
            if (existingUser.getProviderId().equals(socialInfo.getProviderId())) {
                return buildSocialLoginResponse(existingUser);
            }
            throw new ConflictException("A security conflict occurred. The Apple account does not match the one previously linked.");
        }

        // apple user with same email but different provider_id
        if (currentProvider == AuthProvider.APPLE) {
            throw new ConflictException("A security conflict occurred. A different Apple account is already associated with this email.");
        }

        // Google or email_google — conflict, cannot link Apple to Google
        if (currentProvider.isGoogleEnabled()) {
            throw new ConflictException("An account already exists with this email using Google Sign-In. Please sign in with Google or use your existing account method.");
        }

        throw new ConflictException("An account already exists with this email. Please sign in with your existing account method.");
    }

    private AuthResponse linkSocialToEmailAccount(User existingUser, AuthProvider linkedProvider,
                                                   SocialTokenVerifierService.SocialUserInfo socialInfo) {
        requireActiveAccount(existingUser);
        log.info("Linking {} to existing email account for user: {}", linkedProvider, existingUser.getId());

        existingUser.setAuthProvider(linkedProvider.getValue());
        existingUser.setProviderId(socialInfo.getProviderId());
        // Set email_verified = true if social provider confirms, never change true to false
        if (socialInfo.isEmailVerified()) {
            existingUser.setEmailVerified(true);
        }
        // Keep existing full_name unless null/empty
        if ((existingUser.getFullName() == null || existingUser.getFullName().isBlank()) && socialInfo.getFullName() != null) {
            existingUser.setFullName(socialInfo.getFullName());
        }
        // Keep existing password, role, created_at

        userRepository.save(existingUser);
        userRepository.flush();

        String message = linkedProvider == AuthProvider.EMAIL_GOOGLE
                ? "Your Google account has been linked to your existing email account."
                : "Your Apple account has been linked to your existing email account.";

        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(existingUser.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String sessionId = refreshSessions.start(existingUser.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                existingUser.getId(), existingUser.getEmail(), existingUser.getRole(),
                activeJurisdiction.getJurisdiction().getId(), existingUser.getEmailVerified(),
                existingUser.getAuthProvider(), false, sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(existingUser.getId(), sessionId);

        return AuthResponse.builder()
                .userId(existingUser.getId())
                .email(existingUser.getEmail())
                .fullName(existingUser.getFullName())
                .role(existingUser.getRole())
                .authProvider(existingUser.getAuthProvider())
                .guest(false)
                .emailVerified(existingUser.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(existingUser.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message(message)
                .build();
    }

    /** Every sign-in path must call this (directly or through {@link #buildSocialLoginResponse}). */
    private static void requireActiveAccount(User user) {
        if (user.isDeactivated()) {
            throw new com.habeshadrive.theorytest.common.exception.AccountDeactivatedException();
        }
    }

    private AuthResponse buildSocialLoginResponse(User user) {
        requireActiveAccount(user);
        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(user.getId())
                .orElseThrow(() -> new BadRequestException("No active jurisdiction found"));

        String sessionId = refreshSessions.start(user.getId());
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getRole(),
                activeJurisdiction.getJurisdiction().getId(), user.getEmailVerified(),
                user.getAuthProvider(), Boolean.TRUE.equals(user.getIsGuest()), sessionId
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId(), sessionId);

        return AuthResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(Boolean.TRUE.equals(user.getIsGuest()))
                .emailVerified(user.getEmailVerified())
                .activeJurisdictionId(activeJurisdiction.getJurisdiction().getId())
                .activeJurisdiction(buildJurisdictionInfo(activeJurisdiction.getJurisdiction()))
                .userLanguages(buildUserLanguages(user.getId()))
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .build();
    }

    private void upgradeToEmail(User guestUser, GuestUpgradeRequest request) {
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            throw new BadRequestException("Email is required for email upgrade");
        }
        if (request.getPassword() == null || request.getPassword().isBlank()) {
            throw new BadRequestException("Password is required for email upgrade");
        }
        if (userRepository.existsActiveByEmailIgnoreCase(request.getEmail())) {
            throw new ConflictException("Email already registered");
        }

        guestUser.setEmail(request.getEmail());
        guestUser.setPassword(passwordEncoder.encode(request.getPassword()));
        guestUser.setFullName(request.getFullName());
        guestUser.setAuthProvider(AuthProvider.EMAIL.getValue());
        guestUser.setIsGuest(false);
        guestUser.setEmailVerified(false);

        // Send verification email
        String verificationToken = emailVerificationService.createEmailVerificationToken(guestUser.getId());
        authEmailService.sendVerificationEmail(guestUser.getEmail(), verificationToken);
    }

    private void upgradeToSocial(User guestUser, AuthProvider provider, SocialTokenVerifierService.SocialUserInfo socialInfo) {
        // Check no other account exists with this provider + provider_id
        var existing = userRepository.findByAuthProviderAndProviderIdAndDeletedAtIsNull(provider.getValue(), socialInfo.getProviderId());
        if (existing.isPresent() && !existing.get().getId().equals(guestUser.getId())) {
            throw new ConflictException("An account already exists with this " + provider.getValue() + " identity");
        }

        guestUser.setAuthProvider(provider.getValue());
        guestUser.setProviderId(socialInfo.getProviderId());
        guestUser.setIsGuest(false);
        if (socialInfo.getEmail() != null && !socialInfo.getEmail().isBlank()) {
            // Check email conflict (case-insensitive)
            var emailUser = userRepository.findActiveByEmailIgnoreCase(socialInfo.getEmail());
            if (emailUser.isPresent() && !emailUser.get().getId().equals(guestUser.getId())) {
                throw new ConflictException("An account with this email already exists");
            }
            guestUser.setEmail(socialInfo.getEmail());
        }
        if (socialInfo.getFullName() != null && !socialInfo.getFullName().isBlank()) {
            guestUser.setFullName(socialInfo.getFullName());
        }
        guestUser.setEmailVerified(socialInfo.isEmailVerified());
    }

    private void setupUserJurisdictionAndSettings(User user, com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction jurisdiction,
                                                   Long jurisdictionId, List<Long> languageIds) {
        UserJurisdiction userJurisdiction = UserJurisdiction.builder()
                .userId(user.getId())
                .jurisdiction(jurisdiction)
                .isActive(true)
                .build();
        userJurisdictionRepository.save(userJurisdiction);

        createUserLanguages(user.getId(), jurisdictionId, languageIds);

        UserSettings languageSetting = UserSettings.builder()
                .userId(user.getId())
                .settingName("preferred_language")
                .settingValue("en")
                .build();
        userSettingsRepository.save(languageSetting);

        UserSettings notificationSetting = UserSettings.builder()
                .userId(user.getId())
                .settingName("notifications_enabled")
                .settingValue("true")
                .build();
        userSettingsRepository.save(notificationSetting);

        UserSettings soundSetting = UserSettings.builder()
                .userId(user.getId())
                .settingName("sound_enabled")
                .settingValue("true")
                .build();
        userSettingsRepository.save(soundSetting);
    }
}
