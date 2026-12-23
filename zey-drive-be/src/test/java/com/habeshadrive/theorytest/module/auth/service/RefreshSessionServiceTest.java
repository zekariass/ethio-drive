package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.module.auth.domain.RefreshToken;
import com.habeshadrive.theorytest.module.auth.repository.RefreshTokenRepository;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RefreshSessionServiceTest {

    private static final long THIRTY_DAYS_MS = 30L * 24 * 60 * 60 * 1000;

    @Mock private RefreshTokenRepository repository;
    @InjectMocks private RefreshSessionService sessions;

    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(sessions, "refreshTokenExpirationMs", THIRTY_DAYS_MS);
    }

    @Test
    @DisplayName("start saves an active session for the user and returns its id")
    void start() {
        String id = sessions.start(userId);

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getToken()).isEqualTo(id);
        assertThat(id).doesNotStartWith(RefreshSessionService.MARKER_PREFIX);
        assertThat(saved.getValue().getUserId()).isEqualTo(userId);
        assertThat(saved.getValue().getRevoked()).isFalse();
        assertThat(saved.getValue().getExpiresAt()).isAfter(Instant.now().plus(29, ChronoUnit.DAYS));
    }

    @Test
    @DisplayName("renew extends the session in one conditional update, about 30 days ahead")
    void renewActive() {
        when(repository.extendActive(eq("sid-1"), eq(userId), any(Instant.class), any(Instant.class))).thenReturn(1);

        assertThat(sessions.renew("sid-1", userId)).isTrue();

        ArgumentCaptor<Instant> now = ArgumentCaptor.forClass(Instant.class);
        ArgumentCaptor<Instant> until = ArgumentCaptor.forClass(Instant.class);
        verify(repository).extendActive(eq("sid-1"), eq(userId), now.capture(), until.capture());
        assertThat(until.getValue()).isEqualTo(now.getValue().plusMillis(THIRTY_DAYS_MS));
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("renew refuses when no active session of the user matched (revoked, expired or foreign)")
    void renewRefused() {
        when(repository.extendActive(eq("sid-1"), eq(userId), any(Instant.class), any(Instant.class))).thenReturn(0);
        assertThat(sessions.renew("sid-1", userId)).isFalse();
    }

    @Test
    @DisplayName("revoke ends only the given session of the user")
    void revoke() {
        sessions.revoke("mine", userId);
        verify(repository).revokeOne(eq("mine"), eq(userId), any(Instant.class));
        verify(repository, never()).save(any());
    }

    @Test
    @DisplayName("revokeAll ends every session and writes a marker that stops older tokens without a session")
    void revokeAll() {
        sessions.revokeAll(userId);

        verify(repository).revokeAllByUserId(eq(userId), any(Instant.class));
        RefreshToken marker = capturedMarker();
        assertThat(marker.getUserId()).isEqualTo(userId);
        assertThat(marker.getToken()).startsWith(RefreshSessionService.MARKER_PREFIX);
        assertThat(marker.getRevoked()).isTrue();
        assertThat(marker.getRevokedAt()).isNotNull();
        assertThat(marker.getExpiresAt()).isAfter(Instant.now().plus(29, ChronoUnit.DAYS));
    }

    @Test
    @DisplayName("revokeAllExcept keeps the caller's session; with no session id it ends all")
    void revokeAllExcept() {
        sessions.revokeAllExcept(userId, "keep");
        verify(repository).revokeAllByUserIdExcept(eq(userId), eq("keep"), any(Instant.class));
        verify(repository, never()).revokeAllByUserId(any(), any());
        assertThat(capturedMarker().getToken()).startsWith(RefreshSessionService.MARKER_PREFIX);

        clearInvocations(repository);
        sessions.revokeAllExcept(userId, null);
        verify(repository).revokeAllByUserId(eq(userId), any(Instant.class));
    }

    @Test
    @DisplayName("revokeTokensWithoutSession writes only a marker: real sessions stay")
    void revokeTokensWithoutSession() {
        sessions.revokeTokensWithoutSession(userId);

        assertThat(capturedMarker().getToken()).startsWith(RefreshSessionService.MARKER_PREFIX);
        verify(repository, never()).revokeAllByUserId(any(), any());
        verify(repository, never()).revokeOne(any(), any(), any());
    }

    @Test
    @DisplayName("a token without a session is allowed only if no marker is newer than it, and only with an issue time")
    void tokenWithoutSessionAllowed() {
        Instant issued = Instant.now().minus(3, ChronoUnit.DAYS);
        when(repository.existsByUserIdAndTokenStartingWithAndRevokedAtGreaterThanEqual(
                userId, RefreshSessionService.MARKER_PREFIX, issued)).thenReturn(false, true);

        assertThat(sessions.tokenWithoutSessionAllowed(userId, issued)).isTrue();
        assertThat(sessions.tokenWithoutSessionAllowed(userId, issued)).isFalse();
        assertThat(sessions.tokenWithoutSessionAllowed(userId, null)).isFalse();
    }

    private RefreshToken capturedMarker() {
        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(repository).save(saved.capture());
        return saved.getValue();
    }
}
