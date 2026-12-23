package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.module.auth.domain.RefreshToken;
import com.habeshadrive.theorytest.module.auth.repository.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

/**
 * Sign-in sessions of registered users, so that a refresh token can be cancelled before it expires.
 *
 * <p>Every sign-in starts a session: a row in {@code refresh_tokens} whose {@code token} column holds a random
 * session id. That id is written into the access and refresh tokens as the {@code sid} claim. A refresh is
 * allowed only while the session is active (not revoked, not expired) and extends it. Logout revokes the
 * session; a password reset, a password change (other sessions) or an admin deactivating the account
 * revokes all of the user's sessions. Guests are not covered here: their sessions live in
 * {@code guest_sessions}.
 *
 * <p>Refresh tokens issued before sessions existed carry no session id and cannot be revoked one by one.
 * For them every "revoke all" also writes a <em>marker</em>: an already revoked row whose token starts with
 * {@value #MARKER_PREFIX}. A token without a session id is accepted only if no marker of its user is newer
 * than the token. Markers expire like sessions and are purged with them.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RefreshSessionService {

    /** Token prefix of revoke-all markers; session ids are plain UUIDs, so they never start with it. */
    static final String MARKER_PREFIX = "all:";

    private final RefreshTokenRepository repository;

    @Value("${app.jwt.refresh-token-expiration}")
    private long refreshTokenExpirationMs;

    /** Starts a session for a sign-in and returns its id (the {@code sid} claim). */
    @Transactional
    public String start(UUID userId) {
        String sessionId = UUID.randomUUID().toString();
        repository.save(RefreshToken.builder()
                .userId(userId)
                .token(sessionId)
                .expiresAt(Instant.now().plusMillis(refreshTokenExpirationMs))
                .build());
        return sessionId;
    }

    /**
     * Allows a refresh: true if the session belongs to the user and is still active. Its expiry then moves
     * forward by the refresh-token lifetime (a sliding window, like the token itself). One conditional
     * update, so a logout or revocation committing at the same moment is never undone.
     */
    @Transactional
    public boolean renew(String sessionId, UUID userId) {
        Instant now = Instant.now();
        return repository.extendActive(sessionId, userId, now, now.plusMillis(refreshTokenExpirationMs)) > 0;
    }

    /** Ends one session (logout). Unknown or foreign session ids are ignored. */
    @Transactional
    public void revoke(String sessionId, UUID userId) {
        repository.revokeOne(sessionId, userId, Instant.now());
    }

    /** Ends every session of a user (password reset, account deactivated), including old tokens without one. */
    @Transactional
    public void revokeAll(UUID userId) {
        Instant now = Instant.now();
        repository.revokeAllByUserId(userId, now);
        writeMarker(userId, now);
    }

    /**
     * Ends every session of a user except the one given (password change: the device that changed it stays
     * signed in). Old tokens without a session end too. With a null session id, all sessions end.
     */
    @Transactional
    public void revokeAllExcept(UUID userId, String keepSessionId) {
        if (keepSessionId == null) {
            revokeAll(userId);
            return;
        }
        Instant now = Instant.now();
        repository.revokeAllByUserIdExcept(userId, keepSessionId, now);
        writeMarker(userId, now);
    }

    /**
     * Ends the user's old tokens that carry no session id, leaving real sessions alone. Used for a logout
     * with such a token (it cannot be told apart from the user's other old tokens) and when a guest
     * account is upgraded (its guest tokens must not turn into a registered sign-in).
     */
    @Transactional
    public void revokeTokensWithoutSession(UUID userId) {
        writeMarker(userId, Instant.now());
    }

    /**
     * Whether a refresh token without a session id, issued at {@code issuedAt}, may still be used: only if
     * no revoke-all happened since. A token without an issue time is refused.
     */
    @Transactional(readOnly = true)
    public boolean tokenWithoutSessionAllowed(UUID userId, Instant issuedAt) {
        return issuedAt != null
                && !repository.existsByUserIdAndTokenStartingWithAndRevokedAtGreaterThanEqual(userId, MARKER_PREFIX, issuedAt);
    }

    /** Removes sessions and markers that expired more than a day ago. */
    @Scheduled(cron = "0 30 3 * * *")
    @Transactional
    public void purgeExpired() {
        repository.deleteExpiredTokens(Instant.now().minus(1, ChronoUnit.DAYS));
        log.debug("Expired sign-in sessions purged");
    }

    /** A marker lives as long as a refresh token, so it outlasts every token it is meant to stop. */
    private void writeMarker(UUID userId, Instant now) {
        repository.save(RefreshToken.builder()
                .userId(userId)
                .token(MARKER_PREFIX + UUID.randomUUID())
                .expiresAt(now.plusMillis(refreshTokenExpirationMs))
                .revoked(true)
                .revokedAt(now)
                .build());
    }
}
