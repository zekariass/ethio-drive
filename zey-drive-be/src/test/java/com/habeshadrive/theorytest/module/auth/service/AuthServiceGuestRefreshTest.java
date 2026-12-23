package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.GuestSession;
import com.habeshadrive.theorytest.module.auth.dto.request.RefreshTokenRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.subscription.service.FreeUsageService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceGuestRefreshTest {

    @Mock private UserRepository userRepository;
    @Mock private UserJurisdictionRepository userJurisdictionRepository;
    @Mock private UserSettingsRepository userSettingsRepository;
    @Mock private JurisdictionRepository jurisdictionRepository;
    @Mock private JurisdictionLanguageRepository jurisdictionLanguageRepository;
    @Mock private UserLanguageRepository userLanguageRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private EmailVerificationService emailVerificationService;
    @Mock private AuthEmailService authEmailService;
    @Mock private FreeUsageService freeUsageService;
    @Mock private SocialTokenVerifierService socialTokenVerifierService;
    @Mock private GuestSessionService guestSessionService;
    @Mock private AuthMethodsService authMethodsService;
    @Mock private RefreshSessionService refreshSessions;

    @InjectMocks
    private AuthService authService;

    private UUID guestUserId;
    private User guestUser;
    private User registeredUser;
    private UserJurisdiction activeJurisdiction;
    private Jurisdiction jurisdiction;

    @BeforeEach
    void setUp() {
        // The tokens in these tests are refresh tokens unless a test says otherwise.
        lenient().when(jwtTokenProvider.isRefreshToken(any())).thenReturn(true);

        guestUserId = UUID.randomUUID();

        guestUser = User.builder()
                .id(guestUserId)
                .isGuest(true)
                .role("student")
                .authProvider("guest")
                .emailVerified(false)
                .build();

        registeredUser = User.builder()
                .id(UUID.randomUUID())
                .email("user@example.com")
                .fullName("Test User")
                .isGuest(false)
                .role("student")
                .authProvider("email")
                .emailVerified(true)
                .build();

        Country country = new Country();
        country.setId(1L);
        country.setCountryCode("GB");
        country.setName("Great Britain");
        country.setFlagUrl("https://example.com/flags/gb.svg");
        country.setMainLanguageCode("en");

        jurisdiction = new Jurisdiction();
        jurisdiction.setId(1L);
        jurisdiction.setCode("UK");
        jurisdiction.setName("United Kingdom");
        jurisdiction.setCountry(country);

        activeJurisdiction = UserJurisdiction.builder()
                .userId(guestUserId)
                .jurisdiction(jurisdiction)
                .isActive(true)
                .build();
    }

    @Test
    @DisplayName("Guest refresh with valid token returns new tokens for same guest user")
    void guestRefresh_validToken_returnsNewTokens() {
        String oldToken = "valid-guest-refresh-token";
        String newAccessToken = "new-access-token";
        String newRefreshToken = "new-refresh-token";

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(guestUserId)
                .refreshTokenHash("hash")
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build();

        when(jwtTokenProvider.validateToken(oldToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(oldToken)).thenReturn(guestUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(guestUserId)).thenReturn(Optional.of(guestUser));
        when(guestSessionService.findValidSessionByTokenHash(oldToken)).thenReturn(Optional.of(session));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(guestUserId)).thenReturn(Optional.of(activeJurisdiction));
        when(jwtTokenProvider.generateAccessToken(eq(guestUserId), any(), any(), any(), anyBoolean(), any(), eq(true))).thenReturn(newAccessToken);
        when(jwtTokenProvider.generateRefreshToken(guestUserId)).thenReturn(newRefreshToken);
        when(userLanguageRepository.findByUserId(guestUserId)).thenReturn(Collections.emptyList());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(oldToken).build();
        AuthResponse response = authService.refreshToken(request);

        assertThat(response.getUserId()).isEqualTo(guestUserId);
        assertThat(response.isGuest()).isTrue();
        assertThat(response.getAccessToken()).isEqualTo(newAccessToken);
        assertThat(response.getRefreshToken()).isEqualTo(newRefreshToken);
        verify(guestSessionService).updateSessionToken(eq(session), eq(newRefreshToken));
    }

    @Test
    @DisplayName("Guest refresh preserves same guest_user_id")
    void guestRefresh_preservesSameGuestUserId() {
        String oldToken = "valid-guest-refresh-token";

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(guestUserId)
                .refreshTokenHash("hash")
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build();

        when(jwtTokenProvider.validateToken(oldToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(oldToken)).thenReturn(guestUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(guestUserId)).thenReturn(Optional.of(guestUser));
        when(guestSessionService.findValidSessionByTokenHash(oldToken)).thenReturn(Optional.of(session));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(guestUserId)).thenReturn(Optional.of(activeJurisdiction));
        when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean())).thenReturn("access");
        when(jwtTokenProvider.generateRefreshToken(any())).thenReturn("refresh");
        when(userLanguageRepository.findByUserId(guestUserId)).thenReturn(Collections.emptyList());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(oldToken).build();
        AuthResponse response = authService.refreshToken(request);

        assertThat(response.getUserId()).isEqualTo(guestUserId);
    }

    @Test
    @DisplayName("Expired guest refresh token recovers same guest_user_id through guest_sessions")
    void expiredGuestRefreshToken_recoversSameGuestUserId() {
        String expiredToken = "expired-guest-refresh-token";
        String newAccessToken = "new-access-token";
        String newRefreshToken = "new-refresh-token";

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(guestUserId)
                .refreshTokenHash("hash")
                .expiresAt(Instant.now().plus(300, ChronoUnit.DAYS))
                .build();

        when(jwtTokenProvider.validateToken(expiredToken)).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromExpiredToken(expiredToken)).thenReturn(guestUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(guestUserId)).thenReturn(Optional.of(guestUser));
        when(guestSessionService.findValidSessionByTokenHash(expiredToken)).thenReturn(Optional.of(session));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(guestUserId)).thenReturn(Optional.of(activeJurisdiction));
        when(jwtTokenProvider.generateAccessToken(eq(guestUserId), any(), any(), any(), anyBoolean(), any(), eq(true))).thenReturn(newAccessToken);
        when(jwtTokenProvider.generateRefreshToken(guestUserId)).thenReturn(newRefreshToken);
        when(userLanguageRepository.findByUserId(guestUserId)).thenReturn(Collections.emptyList());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(expiredToken).build();
        AuthResponse response = authService.refreshToken(request);

        assertThat(response.getUserId()).isEqualTo(guestUserId);
        assertThat(response.isGuest()).isTrue();
        assertThat(response.getAccessToken()).isEqualTo(newAccessToken);
        assertThat(response.getRefreshToken()).isEqualTo(newRefreshToken);
        verify(guestSessionService).updateSessionToken(eq(session), eq(newRefreshToken));
    }

    @Test
    @DisplayName("Revoked guest session cannot refresh")
    void revokedGuestSession_cannotRefresh() {
        String token = "revoked-session-token";

        when(jwtTokenProvider.validateToken(token)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(token)).thenReturn(guestUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(guestUserId)).thenReturn(Optional.of(guestUser));
        when(guestSessionService.findValidSessionByTokenHash(token)).thenReturn(Optional.empty());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(token).build();

        assertThatThrownBy(() -> authService.refreshToken(request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid or revoked guest session");
    }

    @Test
    @DisplayName("Registered user refresh works with valid token")
    void registeredUserRefresh_validToken_works() {
        String validToken = "valid-registered-refresh-token";
        UUID regUserId = registeredUser.getId();

        UserJurisdiction regJurisdiction = UserJurisdiction.builder()
                .userId(regUserId)
                .jurisdiction(jurisdiction)
                .isActive(true)
                .build();

        when(jwtTokenProvider.validateToken(validToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(validToken)).thenReturn(regUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(regUserId)).thenReturn(Optional.of(registeredUser));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(regUserId)).thenReturn(Optional.of(regJurisdiction));
        when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean(), any())).thenReturn("access");
        when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh");
        when(userLanguageRepository.findByUserId(regUserId)).thenReturn(Collections.emptyList());
        when(jwtTokenProvider.getSessionId(validToken)).thenReturn("sid-1");
        when(refreshSessions.renew("sid-1", regUserId)).thenReturn(true);

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(validToken).build();
        AuthResponse response = authService.refreshToken(request);

        assertThat(response.getUserId()).isEqualTo(regUserId);
        assertThat(response.isGuest()).isFalse();
        verifyNoInteractions(guestSessionService);
    }

    @Test
    @DisplayName("Registered user is not converted to guest on refresh")
    void registeredUser_notConvertedToGuest() {
        String validToken = "valid-registered-refresh-token";
        UUID regUserId = registeredUser.getId();

        UserJurisdiction regJurisdiction = UserJurisdiction.builder()
                .userId(regUserId)
                .jurisdiction(jurisdiction)
                .isActive(true)
                .build();

        when(jwtTokenProvider.validateToken(validToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(validToken)).thenReturn(regUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(regUserId)).thenReturn(Optional.of(registeredUser));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(regUserId)).thenReturn(Optional.of(regJurisdiction));
        when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean(), any())).thenReturn("access");
        when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh");
        when(userLanguageRepository.findByUserId(regUserId)).thenReturn(Collections.emptyList());
        when(jwtTokenProvider.getSessionId(validToken)).thenReturn("sid-1");
        when(refreshSessions.renew("sid-1", regUserId)).thenReturn(true);

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(validToken).build();
        AuthResponse response = authService.refreshToken(request);

        assertThat(response.isGuest()).isFalse();
        assertThat(response.getAuthProvider()).isEqualTo("email");
    }

    @Test
    @DisplayName("Registered user with expired token gets auth error, not guest recovery")
    void registeredUser_expiredToken_getsAuthError() {
        String expiredToken = "expired-registered-refresh-token";
        UUID regUserId = registeredUser.getId();

        when(jwtTokenProvider.validateToken(expiredToken)).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromExpiredToken(expiredToken)).thenReturn(regUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(regUserId)).thenReturn(Optional.of(registeredUser));

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(expiredToken).build();

        assertThatThrownBy(() -> authService.refreshToken(request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
        verifyNoInteractions(guestSessionService);
    }

    @Test
    @DisplayName("Invalid (malformed) refresh token returns auth error")
    void invalidToken_returnsAuthError() {
        String invalidToken = "totally-invalid-token";

        when(jwtTokenProvider.validateToken(invalidToken)).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromExpiredToken(invalidToken)).thenReturn(null);

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(invalidToken).build();

        assertThatThrownBy(() -> authService.refreshToken(request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
    }

    @Test
    @DisplayName("Refresh token hash is updated after guest refresh")
    void guestRefresh_updatesTokenHash() {
        String oldToken = "old-guest-refresh-token";
        String newRefreshToken = "new-refresh-token";

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(guestUserId)
                .refreshTokenHash("old-hash")
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build();

        when(jwtTokenProvider.validateToken(oldToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(oldToken)).thenReturn(guestUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(guestUserId)).thenReturn(Optional.of(guestUser));
        when(guestSessionService.findValidSessionByTokenHash(oldToken)).thenReturn(Optional.of(session));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(guestUserId)).thenReturn(Optional.of(activeJurisdiction));
        when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean())).thenReturn("access");
        when(jwtTokenProvider.generateRefreshToken(guestUserId)).thenReturn(newRefreshToken);
        when(userLanguageRepository.findByUserId(guestUserId)).thenReturn(Collections.emptyList());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(oldToken).build();
        authService.refreshToken(request);

        verify(guestSessionService).updateSessionToken(session, newRefreshToken);
    }

    @Test
    @DisplayName("Deleted user account cannot refresh")
    void deletedUser_cannotRefresh() {
        String token = "some-token";
        User deletedUser = User.builder()
                .id(UUID.randomUUID())
                .isGuest(true)
                .deletedAt(Instant.now())
                .build();

        when(jwtTokenProvider.validateToken(token)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(token)).thenReturn(deletedUser.getId());
        when(userRepository.findByIdAndDeletedAtIsNull(deletedUser.getId())).thenReturn(Optional.empty());

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(token).build();

        assertThatThrownBy(() -> authService.refreshToken(request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
    }

    private void stubRegisteredRefresh(String token, UUID regUserId) {
        UserJurisdiction regJurisdiction = UserJurisdiction.builder()
                .userId(regUserId).jurisdiction(jurisdiction).isActive(true).build();
        when(jwtTokenProvider.validateToken(token)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(token)).thenReturn(regUserId);
        when(userRepository.findByIdAndDeletedAtIsNull(regUserId)).thenReturn(Optional.of(registeredUser));
        lenient().when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(regUserId)).thenReturn(Optional.of(regJurisdiction));
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean(), any())).thenReturn("access");
        lenient().when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh");
        lenient().when(userLanguageRepository.findByUserId(regUserId)).thenReturn(Collections.emptyList());
    }

    @Test
    @DisplayName("Refresh continues an active sign-in session and keeps its id")
    void refresh_activeSession_keepsSessionId() {
        UUID regUserId = registeredUser.getId();
        stubRegisteredRefresh("rt", regUserId);
        when(jwtTokenProvider.getSessionId("rt")).thenReturn("sid-1");
        when(refreshSessions.renew("sid-1", regUserId)).thenReturn(true);

        authService.refreshToken(RefreshTokenRequest.builder().refreshToken("rt").build());

        verify(jwtTokenProvider).generateRefreshToken(regUserId, "sid-1");
        verify(refreshSessions, never()).start(any());
    }

    @Test
    @DisplayName("Refresh is refused after logout (session revoked)")
    void refresh_revokedSession_refused() {
        UUID regUserId = registeredUser.getId();
        stubRegisteredRefresh("rt", regUserId);
        when(jwtTokenProvider.getSessionId("rt")).thenReturn("sid-1");
        when(refreshSessions.renew("sid-1", regUserId)).thenReturn(false);

        assertThatThrownBy(() -> authService.refreshToken(RefreshTokenRequest.builder().refreshToken("rt").build()))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
        verify(jwtTokenProvider, never()).generateRefreshToken(any(), any());
    }

    @Test
    @DisplayName("A refresh token from before sessions existed moves to a new session (nobody signed out)")
    void refresh_tokenWithoutSession_startsOne() {
        UUID regUserId = registeredUser.getId();
        stubRegisteredRefresh("old-rt", regUserId);
        Instant issued = Instant.now().minus(2, java.time.temporal.ChronoUnit.DAYS);
        when(jwtTokenProvider.getSessionId("old-rt")).thenReturn(null);
        when(jwtTokenProvider.getIssuedAt("old-rt")).thenReturn(issued);
        when(refreshSessions.tokenWithoutSessionAllowed(regUserId, issued)).thenReturn(true);
        when(refreshSessions.start(regUserId)).thenReturn("new-sid");

        authService.refreshToken(RefreshTokenRequest.builder().refreshToken("old-rt").build());

        verify(jwtTokenProvider).generateRefreshToken(regUserId, "new-sid");
        verify(refreshSessions, never()).renew(any(), any());
    }

    @Test
    @DisplayName("A refresh token without a session is refused once the user's tokens were revoked after it")
    void refresh_tokenWithoutSession_revokedLater_refused() {
        UUID regUserId = registeredUser.getId();
        stubRegisteredRefresh("old-rt", regUserId);
        Instant issued = Instant.now().minus(2, java.time.temporal.ChronoUnit.DAYS);
        when(jwtTokenProvider.getSessionId("old-rt")).thenReturn(null);
        when(jwtTokenProvider.getIssuedAt("old-rt")).thenReturn(issued);
        when(refreshSessions.tokenWithoutSessionAllowed(regUserId, issued)).thenReturn(false);

        assertThatThrownBy(() -> authService.refreshToken(RefreshTokenRequest.builder().refreshToken("old-rt").build()))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
        verify(refreshSessions, never()).start(any());
    }

    @Test
    @DisplayName("Logout ends the token's session; an older token without one ends only tokens without a session")
    void logout_revokesSession() {
        UUID regUserId = registeredUser.getId();
        authService.logout(regUserId, "sid-1");
        verify(refreshSessions).revoke("sid-1", regUserId);

        authService.logout(regUserId, null);
        verify(refreshSessions).revokeTokensWithoutSession(regUserId);
        verify(refreshSessions, never()).revokeAll(any());
    }

    @Test
    @DisplayName("An access token cannot be used to refresh")
    void accessToken_cannotRefresh() {
        String accessToken = "a-valid-access-token";
        when(jwtTokenProvider.validateToken(accessToken)).thenReturn(true);
        when(jwtTokenProvider.getUserIdFromToken(accessToken)).thenReturn(registeredUser.getId());
        when(jwtTokenProvider.isRefreshToken(accessToken)).thenReturn(false);

        RefreshTokenRequest request = RefreshTokenRequest.builder().refreshToken(accessToken).build();

        assertThatThrownBy(() -> authService.refreshToken(request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("Invalid refresh token");
        verifyNoInteractions(userRepository, guestSessionService);
        verify(jwtTokenProvider, never()).generateRefreshToken(any());
    }
}
