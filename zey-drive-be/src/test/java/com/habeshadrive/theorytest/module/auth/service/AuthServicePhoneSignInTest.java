package com.habeshadrive.theorytest.module.auth.service;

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
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService.completePhoneSignIn")
class AuthServicePhoneSignInTest {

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

    private static final String PHONE = "251912345678";
    private Jurisdiction et;
    /** user id -> has an active jurisdiction row yet */
    private final AtomicReference<UUID> jurisdictionOwner = new AtomicReference<>();
    private final java.util.Map<UUID, User> saved = new java.util.HashMap<>();

    @BeforeEach
    void setUp() {
        Country country = new Country();
        country.setId(1L);
        country.setCountryCode("ET");
        country.setName("Ethiopia");
        et = new Jurisdiction();
        et.setId(1L);
        et.setCode("ET");
        et.setName("Ethiopia");
        et.setCountry(country);

        lenient().when(jurisdictionRepository.findByCodeAndDeletedAtIsNull("ET")).thenReturn(Optional.of(et));
        lenient().when(jurisdictionRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(et));
        lenient().when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) u.setId(UUID.randomUUID());
            saved.put(u.getId(), u);
            return u;
        });
        lenient().when(userRepository.findByIdAndDeletedAtIsNull(any()))
                .thenAnswer(inv -> Optional.ofNullable(saved.get((UUID) inv.getArgument(0))));
        // The jurisdiction row exists once setupUserJurisdictionAndSettings saved it.
        lenient().when(userJurisdictionRepository.save(any(UserJurisdiction.class))).thenAnswer(inv -> {
            UserJurisdiction uj = inv.getArgument(0);
            jurisdictionOwner.set(uj.getUserId());
            return uj;
        });
        lenient().when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(any())).thenAnswer(inv -> {
            UUID id = inv.getArgument(0);
            return id.equals(jurisdictionOwner.get())
                    ? Optional.of(UserJurisdiction.builder().userId(id).jurisdiction(et).isActive(true).build())
                    : Optional.empty();
        });
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), any(Boolean.class), any(), any(Boolean.class)))
                .thenReturn("access");
        lenient().when(jwtTokenProvider.generateRefreshToken(any())).thenReturn("refresh");
        lenient().when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), any(Boolean.class), any(), any(Boolean.class), any()))
                .thenReturn("access");
        lenient().when(jwtTokenProvider.generateRefreshToken(any(), any())).thenReturn("refresh");
    }

    @Test
    @DisplayName("new number: creates the account with a jurisdiction and free usage")
    void createsNewAccount() {
        when(userRepository.findActiveByPhoneNumberForUpdate(PHONE)).thenReturn(Optional.empty());

        AuthResponse r = authService.completePhoneSignIn(PHONE, null, null, null);

        ArgumentCaptor<User> cap = ArgumentCaptor.forClass(User.class);
        verify(userRepository, atLeastOnce()).save(cap.capture());
        User created = cap.getAllValues().get(0);
        assertThat(created.getPhoneNumber()).isEqualTo(PHONE);
        assertThat(created.getAuthProvider()).isEqualTo("phone");
        assertThat(created.getIsGuest()).isFalse();
        verify(freeUsageService).createUserFreeUsage(created.getId(), 1L);
        assertThat(r.getActiveJurisdictionId()).isEqualTo(1L);
        assertThat(r.isGuest()).isFalse();
        assertThat(r.getAccessToken()).isEqualTo("access");
    }

    @Test
    @DisplayName("guest caller and new number: the guest becomes the phone account (progress kept)")
    void upgradesGuest() {
        UUID guestId = UUID.randomUUID();
        jurisdictionOwner.set(guestId);
        User guest = User.builder().id(guestId).isGuest(true).authProvider("guest").role("student").emailVerified(false).build();
        when(userRepository.findActiveByPhoneNumberForUpdate(PHONE)).thenReturn(Optional.empty());
        saved.put(guestId, guest);

        AuthResponse r = authService.completePhoneSignIn(PHONE, null, null, guestId);

        assertThat(r.getUserId()).isEqualTo(guestId);
        assertThat(guest.getIsGuest()).isFalse();
        assertThat(guest.getPhoneNumber()).isEqualTo(PHONE);
        assertThat(guest.getAuthProvider()).isEqualTo("phone");
        verify(guestSessionService).revokeAllSessions(guestId);
        verify(freeUsageService, never()).createUserFreeUsage(any(), any());
    }

    @Test
    @DisplayName("existing number: signs in to it; a guest caller is retired")
    void signsInExistingAndRetiresGuest() {
        UUID guestId = UUID.randomUUID();
        UUID existingId = UUID.randomUUID();
        jurisdictionOwner.set(existingId);
        User guest = User.builder().id(guestId).isGuest(true).authProvider("guest").role("student").build();
        User existing = User.builder().id(existingId).phoneNumber(PHONE).isGuest(false).authProvider("phone").role("student").emailVerified(false).build();
        when(userRepository.findActiveByPhoneNumberForUpdate(PHONE)).thenReturn(Optional.of(existing));
        saved.put(guestId, guest);

        AuthResponse r = authService.completePhoneSignIn(PHONE, null, List.of(), guestId);

        assertThat(r.getUserId()).isEqualTo(existingId);
        assertThat(guest.getDeletedAt()).isNotNull();
        verify(guestSessionService).revokeAllSessions(guestId);
    }

    @Test
    @DisplayName("existing phone account without a jurisdiction (old flow) gets one")
    void repairsOldPhoneAccount() {
        UUID id = UUID.randomUUID();
        User old = User.builder().id(id).phoneNumber(PHONE).isGuest(false).authProvider("phone").role("student").emailVerified(false).build();
        saved.put(id, old);
        when(userRepository.findActiveByPhoneNumberForUpdate(PHONE)).thenReturn(Optional.of(old));

        AuthResponse r = authService.completePhoneSignIn(PHONE, null, null, null);

        assertThat(r.getUserId()).isEqualTo(id);
        assertThat(r.getActiveJurisdictionId()).isEqualTo(1L);
        verify(freeUsageService).createUserFreeUsage(id, 1L);
    }

    @Test
    @DisplayName("a deactivated account is refused and a guest caller is left alone")
    void deactivatedAccountIsRefused() {
        User user = User.builder().id(UUID.randomUUID()).phoneNumber(PHONE).authProvider("phone").role("student")
                .deactivatedAt(java.time.Instant.now()).build();
        User guest = User.builder().id(UUID.randomUUID()).authProvider("guest").isGuest(true).role("student").build();
        saved.put(guest.getId(), guest);
        when(userRepository.findActiveByPhoneNumberForUpdate(PHONE)).thenReturn(Optional.of(user));

        org.assertj.core.api.Assertions.assertThatThrownBy(
                        () -> authService.completePhoneSignIn(PHONE, null, null, guest.getId()))
                .isInstanceOf(com.habeshadrive.theorytest.common.exception.AccountDeactivatedException.class);
        assertThat(guest.getDeletedAt()).isNull();
    }
}
