package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.AuthProvider;
import com.habeshadrive.theorytest.module.auth.dto.request.LoginRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.RegisterRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.SocialAuthRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.subscription.service.FreeUsageService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserLanguage;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceAccountLinkingTest {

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

    private Jurisdiction jurisdiction;
    private UserJurisdiction activeJurisdiction;
    private Country country;

    @BeforeEach
    void setUp() {
        country = new Country();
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
    }

    private User buildUser(UUID id, String email, String authProvider, String providerId, String password) {
        return User.builder()
                .id(id)
                .email(email)
                .authProvider(authProvider)
                .providerId(providerId)
                .password(password)
                .role("student")
                .emailVerified(false)
                .isGuest(false)
                .build();
    }

    private void mockJurisdiction(UUID userId) {
        activeJurisdiction = UserJurisdiction.builder()
                .userId(userId)
                .jurisdiction(jurisdiction)
                .isActive(true)
                .build();
        lenient().when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(userId))
                .thenReturn(Optional.of(activeJurisdiction));
    }

    private void mockTokenGeneration() {
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean()))
                .thenReturn("access-token");
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean()))
                .thenReturn("access-token");
        lenient().when(jwtTokenProvider.generateRefreshToken(any())).thenReturn("refresh-token");
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean(), any()))
                .thenReturn("access-token");
        lenient().when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh-token");
        lenient().when(userLanguageRepository.findByUserId(any())).thenReturn(Collections.emptyList());
    }

    private void mockNewUserCreationDependencies() {
        // createUserLanguages calls findByIdAndDeletedAtIsNull for the saved user
        lenient().when(userRepository.findByIdAndDeletedAtIsNull(any(UUID.class))).thenAnswer(inv -> {
            UUID id = inv.getArgument(0);
            User u = User.builder().id(id).role("student").email("test@example.com").build();
            return Optional.of(u);
        });
        lenient().when(jurisdictionLanguageRepository.findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(anyLong()))
                .thenReturn(Collections.emptyList());
        lenient().when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(any(UUID.class)))
                .thenReturn(Optional.of(UserJurisdiction.builder()
                        .userId(UUID.randomUUID())
                        .jurisdiction(jurisdiction)
                        .isActive(true)
                        .build()));
    }

    // ========== PART 1: Soft Delete Tests ==========

    @Nested
    @DisplayName("Soft Delete Behavior")
    class SoftDeleteTests {

        @Test
        @DisplayName("1. Deleted email user does not block new email signup with same email")
        void deletedEmailUser_doesNotBlockNewSignup() {
            RegisterRequest request = RegisterRequest.builder()
                    .email("test@example.com")
                    .password("password123")
                    .fullName("New User")
                    .jurisdictionId(1L)
                    .build();

            // No active user with this email (deleted user is ignored)
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("test@example.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(passwordEncoder.encode("password123")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            when(emailVerificationService.createEmailVerificationToken(any())).thenReturn("token");
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            AuthResponse response = authService.register(request);

            assertThat(response).isNotNull();
            assertThat(response.getEmail()).isEqualTo("test@example.com");
            verify(userRepository).save(argThat(u -> u.getAuthProvider().equals("email")));
        }

        @Test
        @DisplayName("2. Deleted Google user does not block new Google signup with same provider_id")
        void deletedGoogleUser_doesNotBlockNewGoogleSignup() {
            String providerId = "google-sub-123";

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId(providerId)
                    .email("user@gmail.com")
                    .fullName("Google User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq(providerId), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@gmail.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("google");
        }

        @Test
        @DisplayName("2b. New Google user without a jurisdiction (web sign-in page) is created in the default one")
        void newGoogleUser_withoutJurisdiction_usesDefaultJurisdiction() {
            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-456")
                    .email("new@gmail.com")
                    .fullName("New Google User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-456"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("new@gmail.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByCodeAndDeletedAtIsNull("ET")).thenReturn(Optional.of(jurisdiction));
            // creating the user's languages looks the resolved jurisdiction up again by id
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response.getAuthProvider()).isEqualTo("google");
            assertThat(response.getActiveJurisdictionId()).isEqualTo(1L);
            verify(freeUsageService).createUserFreeUsage(any(UUID.class), eq(1L));
        }

        @Test
        @DisplayName("3. Deleted Apple user does not block new Apple signup with same provider_id")
        void deletedAppleUser_doesNotBlockNewAppleSignup() {
            String providerId = "apple-sub-123";

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId(providerId)
                    .email("user@icloud.com")
                    .fullName("Apple User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq(providerId), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@icloud.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();
            AuthResponse response = authService.appleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("apple");
        }

        @Test
        @DisplayName("4. Deleted user does not block signup with same email different casing")
        void deletedUser_doesNotBlockDifferentCasingSignup() {
            RegisterRequest request = RegisterRequest.builder()
                    .email("Test@Example.COM")
                    .password("password123")
                    .fullName("New User")
                    .jurisdictionId(1L)
                    .build();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("Test@Example.COM")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(passwordEncoder.encode("password123")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            when(emailVerificationService.createEmailVerificationToken(any())).thenReturn("token");
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            AuthResponse response = authService.register(request);

            assertThat(response).isNotNull();
        }
    }

    // ========== PART 2: User Language Creation ==========

    @Nested
    @DisplayName("User Language Creation")
    class UserLanguageCreationTests {

        @Test
        @DisplayName("Creates user languages only for public jurisdiction languages")
        void createsUserLanguagesOnlyForPublicJurisdictionLanguages() {
            UUID userId = UUID.randomUUID();

            RegisterRequest request = RegisterRequest.builder()
                    .email("public@test.com")
                    .password("password123")
                    .fullName("Public User")
                    .jurisdictionId(1L)
                    .languageIds(List.of(10L, 20L))
                    .build();

            Language publicLanguage = Language.builder()
                    .id(10L)
                    .code("en")
                    .name("English")
                    .nativeName("English")
                    .build();

            Language privateLanguage = Language.builder()
                    .id(20L)
                    .code("am")
                    .name("Amharic")
                    .nativeName("አማርኛ")
                    .build();

            JurisdictionLanguage publicJl = JurisdictionLanguage.builder()
                    .id(100L)
                    .jurisdiction(jurisdiction)
                    .language(publicLanguage)
                    .isActive(true)
                    .isPublic(true)
                    .build();

            JurisdictionLanguage privateJl = JurisdictionLanguage.builder()
                    .id(101L)
                    .jurisdiction(jurisdiction)
                    .language(privateLanguage)
                    .isActive(true)
                    .isPublic(false)
                    .build();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate(request.getEmail())).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(passwordEncoder.encode("password123")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(userId);
                return u;
            });
            when(userRepository.findByIdAndDeletedAtIsNull(userId)).thenReturn(Optional.of(buildUser(userId, request.getEmail(), "email", null, "encoded")));
            when(userLanguageRepository.findByUserId(userId)).thenReturn(Collections.emptyList());
            when(userJurisdictionRepository.save(any(UserJurisdiction.class))).thenAnswer(inv -> inv.getArgument(0));
            when(userSettingsRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(emailVerificationService.createEmailVerificationToken(any(UUID.class))).thenReturn("token");
            doNothing().when(authEmailService).sendVerificationEmail(anyString(), anyString());
            when(freeUsageService.createUserFreeUsage(any(UUID.class), anyLong())).thenReturn(null);
            when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean(), any())).thenReturn("access-token");
            when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh-token");

            when(jurisdictionLanguageRepository.findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(1L))
                    .thenReturn(List.of(publicJl));
            lenient().when(jurisdictionLanguageRepository.findByJurisdictionId(1L))
                    .thenReturn(List.of(publicJl, privateJl));

            authService.register(request);

            ArgumentCaptor<UserLanguage> userLanguageCaptor = ArgumentCaptor.forClass(UserLanguage.class);
            verify(userLanguageRepository, times(1)).save(userLanguageCaptor.capture());
            assertThat(userLanguageCaptor.getValue().getLanguage().getId()).isEqualTo(publicLanguage.getId());
        }
    }

    // ========== PART 3: Account Linking Tests ==========

    @Nested
    @DisplayName("Account Linking - Email Registration")
    class EmailRegistrationLinkingTests {

        @Test
        @DisplayName("5. Active email user signing in with Google same email links to email_google")
        void activeEmailUser_googleSignIn_linksToEmailGoogle() {
            UUID userId = UUID.randomUUID();
            User emailUser = buildUser(userId, "user@example.com", "email", null, "hashed-password");
            emailUser.setEmailVerified(false);
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .fullName("Google User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(emailUser));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_google");
            assertThat(emailUser.getProviderId()).isEqualTo("google-sub-1");
            assertThat(emailUser.getPassword()).isEqualTo("hashed-password");
            assertThat(emailUser.getEmailVerified()).isTrue();
        }

        @Test
        @DisplayName("6. Active email user signing in with Apple same email links to email_apple")
        void activeEmailUser_appleSignIn_linksToEmailApple() {
            UUID userId = UUID.randomUUID();
            User emailUser = buildUser(userId, "user@example.com", "email", null, "hashed-password");
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-1")
                    .email("user@example.com")
                    .fullName("Apple User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(emailUser));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();
            AuthResponse response = authService.appleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_apple");
            assertThat(emailUser.getProviderId()).isEqualTo("apple-sub-1");
        }

        @Test
        @DisplayName("7. Active Google user signing up with email/password same email links to email_google")
        void activeGoogleUser_emailSignup_linksToEmailGoogle() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            googleUser.setEmailVerified(true);
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("newpassword")).thenReturn("encoded-pw");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("newpassword")
                    .fullName("User Name")
                    .jurisdictionId(1L)
                    .build();

            AuthResponse response = authService.register(request);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_google");
            assertThat(response.getMessage()).contains("Google account");
            assertThat(googleUser.getPassword()).isEqualTo("encoded-pw");
            assertThat(googleUser.getProviderId()).isEqualTo("google-sub-1"); // unchanged
            assertThat(googleUser.getEmailVerified()).isTrue(); // not changed to false
        }

        @Test
        @DisplayName("8. Active Apple user signing up with email/password same email links to email_apple")
        void activeAppleUser_emailSignup_linksToEmailApple() {
            UUID userId = UUID.randomUUID();
            User appleUser = buildUser(userId, "user@example.com", "apple", "apple-sub-1", null);
            appleUser.setEmailVerified(true);
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(appleUser));
            when(passwordEncoder.encode("newpassword")).thenReturn("encoded-pw");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("newpassword")
                    .fullName("User Name")
                    .jurisdictionId(1L)
                    .build();

            AuthResponse response = authService.register(request);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_apple");
            assertThat(response.getMessage()).contains("Apple account");
            assertThat(appleUser.getPassword()).isEqualTo("encoded-pw");
            assertThat(appleUser.getProviderId()).isEqualTo("apple-sub-1"); // unchanged
        }
    }

    // ========== PART 3: Cross-Provider Conflict Tests ==========

    @Nested
    @DisplayName("Cross-Provider Conflicts")
    class CrossProviderConflictTests {

        @Test
        @DisplayName("9. Active Google user signing in with Apple same email returns conflict")
        void activeGoogleUser_appleSignIn_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.appleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("Google Sign-In");
        }

        @Test
        @DisplayName("10. Active Apple user signing in with Google same email returns conflict")
        void activeAppleUser_googleSignIn_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User appleUser = buildUser(userId, "user@example.com", "apple", "apple-sub-1", null);

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(appleUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.googleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("Apple Sign-In");
        }

        @Test
        @DisplayName("15. Existing email_google user attempting Apple same email returns conflict")
        void emailGoogleUser_appleAttempt_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", "google-sub-1", "hashed-pw");

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.appleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("Google Sign-In");
        }

        @Test
        @DisplayName("16. Existing email_apple user attempting Google same email returns conflict")
        void emailAppleUser_googleAttempt_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_apple", "apple-sub-1", "hashed-pw");

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.googleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("Apple Sign-In");
        }
    }

    // ========== PART 4: Login Tests ==========

    @Nested
    @DisplayName("Login Behavior")
    class LoginTests {

        @Test
        @DisplayName("11. Existing email_google user can log in with password")
        void emailGoogleUser_canLoginWithPassword() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", "google-sub-1", "hashed-pw");
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            LoginRequest request = LoginRequest.builder().email("user@example.com").password("password123").build();
            AuthResponse response = authService.login(request);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_google");
            verify(authenticationManager).authenticate(any());
        }

        @Test
        @DisplayName("12. Existing email_google user can log in with Google")
        void emailGoogleUser_canLoginWithGoogle() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", "google-sub-1", "hashed-pw");
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.of(user));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getUserId()).isEqualTo(userId);
        }

        @Test
        @DisplayName("13. Existing email_apple user can log in with password")
        void emailAppleUser_canLoginWithPassword() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_apple", "apple-sub-1", "hashed-pw");
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            LoginRequest request = LoginRequest.builder().email("user@example.com").password("password123").build();
            AuthResponse response = authService.login(request);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("email_apple");
        }

        @Test
        @DisplayName("14. Existing email_apple user can log in with Apple")
        void emailAppleUser_canLoginWithApple() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_apple", "apple-sub-1", "hashed-pw");
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-1"), anyList()))
                    .thenReturn(Optional.of(user));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();
            AuthResponse response = authService.appleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getUserId()).isEqualTo(userId);
        }

        @Test
        @DisplayName("Google-only user cannot login with password")
        void googleOnlyUser_cannotLoginWithPassword() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "google", "google-sub-1", null);

            when(userRepository.findActiveByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            LoginRequest request = LoginRequest.builder().email("user@example.com").password("password123").build();

            assertThatThrownBy(() -> authService.login(request))
                    .isInstanceOf(UnauthorizedException.class)
                    .hasMessageContaining("Google Sign-In");
        }

        @Test
        @DisplayName("Apple-only user cannot login with password")
        void appleOnlyUser_cannotLoginWithPassword() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "apple", "apple-sub-1", null);

            when(userRepository.findActiveByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(user));

            LoginRequest request = LoginRequest.builder().email("user@example.com").password("password123").build();

            assertThatThrownBy(() -> authService.login(request))
                    .isInstanceOf(UnauthorizedException.class)
                    .hasMessageContaining("Apple Sign-In");
        }
    }

    // ========== PART 5: Security Conflict Tests ==========

    @Nested
    @DisplayName("Security Conflicts - Different Provider IDs")
    class SecurityConflictTests {

        @Test
        @DisplayName("21. Google login with same email but different Google provider_id returns conflict")
        void googleLogin_differentProviderId_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User existingGoogleUser = buildUser(userId, "user@example.com", "google", "google-sub-OLD", null);

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-NEW")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-NEW"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com"))
                    .thenReturn(Optional.of(existingGoogleUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.googleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("security conflict");
        }

        @Test
        @DisplayName("22. Apple login with same email but different Apple provider_id returns conflict")
        void appleLogin_differentProviderId_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User existingAppleUser = buildUser(userId, "user@example.com", "apple", "apple-sub-OLD", null);

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-NEW")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-NEW"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com"))
                    .thenReturn(Optional.of(existingAppleUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.appleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("security conflict");
        }
    }

    // ========== PART 6: Data Preservation During Linking ==========

    @Nested
    @DisplayName("Data Preservation During Linking")
    class DataPreservationTests {

        @Test
        @DisplayName("23. Linking does not overwrite existing full_name when full_name is already present")
        void linking_doesNotOverwriteExistingFullName() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            googleUser.setFullName("Existing Name");
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("password")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("New Name")
                    .jurisdictionId(1L)
                    .build();

            authService.register(request);

            assertThat(googleUser.getFullName()).isEqualTo("Existing Name");
        }

        @Test
        @DisplayName("24. Linking fills full_name when existing full_name is null/empty")
        void linking_fillsFullName_whenNull() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            googleUser.setFullName(null);
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("password")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("New Name")
                    .jurisdictionId(1L)
                    .build();

            authService.register(request);

            assertThat(googleUser.getFullName()).isEqualTo("New Name");
        }

        @Test
        @DisplayName("25. Linking does not overwrite existing role")
        void linking_doesNotOverwriteRole() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            googleUser.setRole("student");
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("password")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            authService.register(request);

            assertThat(googleUser.getRole()).isEqualTo("student");
        }

        @Test
        @DisplayName("26. Linking does not change existing created_at")
        void linking_doesNotChangeCreatedAt() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            Instant originalCreatedAt = Instant.parse("2024-01-01T00:00:00Z");
            googleUser.setCreatedAt(originalCreatedAt);
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("password")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            authService.register(request);

            assertThat(googleUser.getCreatedAt()).isEqualTo(originalCreatedAt);
        }

        @Test
        @DisplayName("28. Linking never changes email_verified from true to false")
        void linking_neverChangesEmailVerifiedFromTrueToFalse() {
            UUID userId = UUID.randomUUID();
            User googleUser = buildUser(userId, "user@example.com", "google", "google-sub-1", null);
            googleUser.setEmailVerified(true);
            mockJurisdiction(userId);
            mockTokenGeneration();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(googleUser));
            when(passwordEncoder.encode("password")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            authService.register(request);

            // email_verified should remain true, not be set to false
            assertThat(googleUser.getEmailVerified()).isTrue();
        }

        @Test
        @DisplayName("Google linking to email account sets email_verified true if Google confirms")
        void googleLinking_setsEmailVerifiedTrue() {
            UUID userId = UUID.randomUUID();
            User emailUser = buildUser(userId, "user@example.com", "email", null, "hashed-pw");
            emailUser.setEmailVerified(false);
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .fullName("Google User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(emailUser));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            authService.googleLogin(request, null);

            assertThat(emailUser.getEmailVerified()).isTrue();
        }
    }

    // ========== PART 7: Apple Without Email ==========

    @Nested
    @DisplayName("Apple Login Edge Cases")
    class AppleEdgeCaseTests {

        @Test
        @DisplayName("19. Apple login without email works if provider_id already exists")
        void appleLogin_noEmail_worksIfProviderIdExists() {
            UUID userId = UUID.randomUUID();
            User appleUser = buildUser(userId, "user@icloud.com", "apple", "apple-sub-1", null);
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-1")
                    .email(null)  // Apple did not return email
                    .emailVerified(false)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-1"), anyList()))
                    .thenReturn(Optional.of(appleUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();
            AuthResponse response = authService.appleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getUserId()).isEqualTo(userId);
        }

        @Test
        @DisplayName("20. Apple login without email and no existing provider_id returns error")
        void appleLogin_noEmail_noProviderIdExists_returnsError() {
            SocialTokenVerifierService.SocialUserInfo appleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("apple-sub-NEW")
                    .email(null)
                    .emailVerified(false)
                    .build();

            when(socialTokenVerifierService.verifyAppleToken("apple-token")).thenReturn(appleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("apple-sub-NEW"), anyList()))
                    .thenReturn(Optional.empty());

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("apple-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.appleLogin(request, null))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("email");
        }
    }

    // ========== PART 8: Email Signup Conflict Tests ==========

    @Nested
    @DisplayName("Email Signup Conflicts")
    class EmailSignupConflictTests {

        @Test
        @DisplayName("Email signup against existing email user returns conflict")
        void emailSignup_existingEmailUser_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User emailUser = buildUser(userId, "user@example.com", "email", null, "hashed-pw");

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(emailUser));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            assertThatThrownBy(() -> authService.register(request))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("already exists");
        }

        @Test
        @DisplayName("Email signup against existing email_google user returns conflict")
        void emailSignup_existingEmailGoogleUser_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", "google-sub-1", "hashed-pw");

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            assertThatThrownBy(() -> authService.register(request))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("already exists");
        }

        @Test
        @DisplayName("Email signup against existing email_apple user returns conflict")
        void emailSignup_existingEmailAppleUser_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_apple", "apple-sub-1", "hashed-pw");

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));

            RegisterRequest request = RegisterRequest.builder()
                    .email("user@example.com")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            assertThatThrownBy(() -> authService.register(request))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("already exists");
        }

        @Test
        @DisplayName("17. Two active users cannot have the same email with different casing (enforced at DB level)")
        void emailCaseInsensitiveUniqueness() {
            // This is enforced at the database level via the partial unique index.
            // At the application level, we use case-insensitive lookup which prevents it.
            UUID userId = UUID.randomUUID();
            User existingUser = buildUser(userId, "user@example.com", "email", null, "hashed-pw");

            // Lookup with different casing returns the existing user
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("User@Example.COM")).thenReturn(Optional.of(existingUser));

            RegisterRequest request = RegisterRequest.builder()
                    .email("User@Example.COM")
                    .password("password")
                    .fullName("Name")
                    .jurisdictionId(1L)
                    .build();

            assertThatThrownBy(() -> authService.register(request))
                    .isInstanceOf(ConflictException.class);
        }
    }

    // ========== PART 9: Provider ID Uniqueness ==========

    @Nested
    @DisplayName("Provider ID Uniqueness")
    class ProviderIdUniquenessTests {

        @Test
        @DisplayName("29. provider_id unique partial index allows duplicate when previous user is deleted (DB level)")
        void providerIdIndex_allowsDuplicateWhenDeleted() {
            // Tested via migration + DB constraints. At app level we test that a new user
            // can be created when no active user has the same provider_id.
            String providerId = "google-sub-reused";

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId(providerId)
                    .email("newuser@example.com")
                    .fullName("New User")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq(providerId), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("newuser@example.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(response.getAuthProvider()).isEqualTo("google");
        }

        @Test
        @DisplayName("30. email unique partial index allows duplicate email when previous user is deleted (DB level)")
        void emailIndex_allowsDuplicateWhenDeleted() {
            // Same as test 1 - no active user found means new signup is allowed
            RegisterRequest request = RegisterRequest.builder()
                    .email("reused@example.com")
                    .password("password123")
                    .fullName("New User")
                    .jurisdictionId(1L)
                    .build();

            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("reused@example.com")).thenReturn(Optional.empty());
            when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(jurisdiction));
            when(passwordEncoder.encode("password123")).thenReturn("encoded");
            when(userRepository.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                u.setId(UUID.randomUUID());
                return u;
            });
            when(emailVerificationService.createEmailVerificationToken(any())).thenReturn("token");
            mockTokenGeneration();
            mockNewUserCreationDependencies();

            AuthResponse response = authService.register(request);

            assertThat(response).isNotNull();
            assertThat(response.getEmail()).isEqualTo("reused@example.com");
        }

        @Test
        @DisplayName("18. Two active users cannot have the same provider_id (conflict at email lookup)")
        void twoActiveUsers_cannotShareProviderId() {
            // If provider_id is already in use by another active user with a different email,
            // the provider_id lookup will find the existing user and log them in instead.
            // This is a DB constraint test ultimately. At app level, the provider_id lookup
            // ensures no new user is created when provider_id already exists.
            UUID existingUserId = UUID.randomUUID();
            User existingUser = buildUser(existingUserId, "existing@example.com", "google", "google-sub-shared", null);
            mockJurisdiction(existingUserId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-shared")
                    .email("different@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-shared"), anyList()))
                    .thenReturn(Optional.of(existingUser));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            // Logs in the existing user (the one who owns the provider_id)
            assertThat(response.getUserId()).isEqualTo(existingUserId);
        }
    }

    // ========== PART 10: email_google Provider ID Conflict ==========

    @Nested
    @DisplayName("email_google Provider ID Conflict")
    class EmailGoogleProviderIdConflictTests {

        @Test
        @DisplayName("email_google user with different Google provider_id returns security conflict")
        void emailGoogleUser_differentProviderId_returnsConflict() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", "google-sub-OLD", "hashed-pw");

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-NEW")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-NEW"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();

            assertThatThrownBy(() -> authService.googleLogin(request, null))
                    .isInstanceOf(ConflictException.class)
                    .hasMessageContaining("security conflict");
        }

        @Test
        @DisplayName("email_google user with null provider_id gets it filled on Google login")
        void emailGoogleUser_nullProviderId_getsFilled() {
            UUID userId = UUID.randomUUID();
            User user = buildUser(userId, "user@example.com", "email_google", null, "hashed-pw");
            mockJurisdiction(userId);
            mockTokenGeneration();

            SocialTokenVerifierService.SocialUserInfo googleInfo = SocialTokenVerifierService.SocialUserInfo.builder()
                    .providerId("google-sub-1")
                    .email("user@example.com")
                    .emailVerified(true)
                    .build();

            when(socialTokenVerifierService.verifyGoogleToken("google-token")).thenReturn(googleInfo);
            when(userRepository.findActiveByProviderIdAndAuthProviderInForUpdate(eq("google-sub-1"), anyList()))
                    .thenReturn(Optional.empty());
            when(userRepository.findActiveByEmailIgnoreCaseForUpdate("user@example.com")).thenReturn(Optional.of(user));
            when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

            SocialAuthRequest request = SocialAuthRequest.builder().idToken("google-token").jurisdictionId(1L).build();
            AuthResponse response = authService.googleLogin(request, null);

            assertThat(response).isNotNull();
            assertThat(user.getProviderId()).isEqualTo("google-sub-1");
        }
    }
}
