package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.module.auth.domain.GuestSession;
import com.habeshadrive.theorytest.module.auth.repository.GuestSessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GuestSessionServiceTest {

    @Mock
    private GuestSessionRepository guestSessionRepository;

    @InjectMocks
    private GuestSessionService guestSessionService;

    private static final long GUEST_SESSION_DURATION_MS = 31536000000L; // 365 days

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(guestSessionService, "guestSessionDurationMs", GUEST_SESSION_DURATION_MS);
    }

    @Test
    @DisplayName("createGuestSession stores hashed refresh token, not raw token")
    void createGuestSession_storesHashedToken() {
        UUID guestUserId = UUID.randomUUID();
        String rawRefreshToken = "eyJhbGciOiJIUzI1NiJ9.test-refresh-token";

        when(guestSessionRepository.save(any(GuestSession.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        GuestSession session = guestSessionService.createGuestSession(guestUserId, rawRefreshToken);

        ArgumentCaptor<GuestSession> captor = ArgumentCaptor.forClass(GuestSession.class);
        verify(guestSessionRepository).save(captor.capture());

        GuestSession saved = captor.getValue();
        assertThat(saved.getGuestUserId()).isEqualTo(guestUserId);
        assertThat(saved.getRefreshTokenHash()).isNotEqualTo(rawRefreshToken);
        assertThat(saved.getRefreshTokenHash()).hasSize(64); // SHA-256 hex
        assertThat(saved.getExpiresAt()).isAfter(Instant.now());
        assertThat(saved.getRevokedAt()).isNull();
    }

    @Test
    @DisplayName("findValidSessionByTokenHash returns session for valid hash")
    void findValidSessionByTokenHash_returnsSession() {
        String rawRefreshToken = "test-refresh-token";
        String hash = guestSessionService.hashToken(rawRefreshToken);

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(UUID.randomUUID())
                .refreshTokenHash(hash)
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build();

        when(guestSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash))
                .thenReturn(Optional.of(session));

        Optional<GuestSession> result = guestSessionService.findValidSessionByTokenHash(rawRefreshToken);

        assertThat(result).isPresent();
        assertThat(result.get().getId()).isEqualTo(1L);
    }

    @Test
    @DisplayName("findValidSessionByTokenHash returns empty for expired session")
    void findValidSessionByTokenHash_returnsEmptyForExpiredSession() {
        String rawRefreshToken = "test-refresh-token";
        String hash = guestSessionService.hashToken(rawRefreshToken);

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(UUID.randomUUID())
                .refreshTokenHash(hash)
                .expiresAt(Instant.now().minus(1, ChronoUnit.DAYS))
                .build();

        when(guestSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash))
                .thenReturn(Optional.of(session));

        Optional<GuestSession> result = guestSessionService.findValidSessionByTokenHash(rawRefreshToken);

        assertThat(result).isEmpty();
    }

    @Test
    @DisplayName("findValidSessionByTokenHash returns empty for revoked session")
    void findValidSessionByTokenHash_returnsEmptyForRevokedSession() {
        String rawRefreshToken = "test-refresh-token";
        String hash = guestSessionService.hashToken(rawRefreshToken);

        when(guestSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash))
                .thenReturn(Optional.empty());

        Optional<GuestSession> result = guestSessionService.findValidSessionByTokenHash(rawRefreshToken);

        assertThat(result).isEmpty();
    }

    @Test
    @DisplayName("updateSessionToken updates hash and extends expiry")
    void updateSessionToken_updatesHashAndExpiry() {
        String oldToken = "old-refresh-token";
        String newToken = "new-refresh-token";
        String oldHash = guestSessionService.hashToken(oldToken);
        String newHash = guestSessionService.hashToken(newToken);

        GuestSession session = GuestSession.builder()
                .id(1L)
                .guestUserId(UUID.randomUUID())
                .refreshTokenHash(oldHash)
                .expiresAt(Instant.now().plus(1, ChronoUnit.DAYS))
                .build();

        when(guestSessionRepository.save(any(GuestSession.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        guestSessionService.updateSessionToken(session, newToken);

        assertThat(session.getRefreshTokenHash()).isEqualTo(newHash);
        assertThat(session.getRefreshTokenHash()).isNotEqualTo(oldHash);
        assertThat(session.getExpiresAt()).isAfter(Instant.now());
        verify(guestSessionRepository).save(session);
    }

    @Test
    @DisplayName("revokeAllSessions calls repository with correct parameters")
    void revokeAllSessions_callsRepository() {
        UUID guestUserId = UUID.randomUUID();

        guestSessionService.revokeAllSessions(guestUserId);

        verify(guestSessionRepository).revokeAllByGuestUserId(eq(guestUserId), any(Instant.class));
    }

    @Test
    @DisplayName("hashToken produces consistent SHA-256 hex output")
    void hashToken_producesConsistentOutput() {
        String token = "test-token-value";

        String hash1 = guestSessionService.hashToken(token);
        String hash2 = guestSessionService.hashToken(token);

        assertThat(hash1).isEqualTo(hash2);
        assertThat(hash1).hasSize(64);
        assertThat(hash1).matches("[0-9a-f]{64}");
    }

    @Test
    @DisplayName("hashToken produces different output for different tokens")
    void hashToken_producesDifferentOutputForDifferentTokens() {
        String hash1 = guestSessionService.hashToken("token-a");
        String hash2 = guestSessionService.hashToken("token-b");

        assertThat(hash1).isNotEqualTo(hash2);
    }
}
