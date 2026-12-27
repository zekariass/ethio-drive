package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService.completeEmailSignIn")
class AuthServiceEmailSignInTest {

    @Mock private UserRepository userRepository;
    @Mock private UserJurisdictionRepository userJurisdictionRepository;
    @Mock private UserLanguageRepository userLanguageRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private RefreshSessionService refreshSessions;

    @InjectMocks
    private AuthService authService;

    @ParameterizedTest
    @ValueSource(strings = {"admin", "data_entry"})
    @DisplayName("staff sign in with an email code, like everyone else, and keep their role")
    void staffSignInWithEmailCode(String role) {
        User staff = User.builder().email("staff@example.test").role(role).isGuest(false).emailVerified(true).build();
        staff.setId(UUID.randomUUID());
        Country country = new Country();
        country.setId(1L);
        country.setCountryCode("ET");
        country.setName("Ethiopia");
        Jurisdiction et = new Jurisdiction();
        et.setId(1L);
        et.setCode("ET");
        et.setName("Ethiopia");
        et.setCountry(country);
        when(userRepository.findActiveByEmailIgnoreCaseForUpdate("staff@example.test")).thenReturn(Optional.of(staff));
        when(userJurisdictionRepository.findByUserIdAndIsActiveTrue(staff.getId()))
                .thenReturn(Optional.of(UserJurisdiction.builder().userId(staff.getId()).jurisdiction(et).isActive(true).build()));

        AuthResponse response = authService.completeEmailSignIn("staff@example.test", null, null, null);

        assertThat(response.getUserId()).isEqualTo(staff.getId());
        assertThat(response.getRole()).isEqualTo(role);
    }
}
