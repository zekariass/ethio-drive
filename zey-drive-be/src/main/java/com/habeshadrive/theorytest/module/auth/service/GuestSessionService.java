package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.module.auth.domain.GuestSession;
import com.habeshadrive.theorytest.module.auth.repository.GuestSessionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class GuestSessionService {

    private final GuestSessionRepository guestSessionRepository;

    @Value("${app.auth.guest-session-duration-ms:31536000000}")
    private long guestSessionDurationMs;

    @Transactional
    public GuestSession createGuestSession(UUID guestUserId, String refreshToken) {
        String hash = hashToken(refreshToken);
        Instant expiresAt = Instant.now().plusMillis(guestSessionDurationMs);

        GuestSession session = GuestSession.builder()
                .guestUserId(guestUserId)
                .refreshTokenHash(hash)
                .expiresAt(expiresAt)
                .build();

        GuestSession saved = guestSessionRepository.save(session);
        log.info("Guest session created for guest user: {}", guestUserId);
        return saved;
    }

    public Optional<GuestSession> findValidSessionByTokenHash(String refreshToken) {
        String hash = hashToken(refreshToken);
        return guestSessionRepository.findByRefreshTokenHashAndRevokedAtIsNull(hash)
                .filter(session -> session.getExpiresAt().isAfter(Instant.now()));
    }

    public Optional<GuestSession> findLatestActiveSessionByUserId(UUID guestUserId) {
        return guestSessionRepository.findFirstByGuestUserIdAndRevokedAtIsNullOrderByCreatedAtDesc(guestUserId);
    }

    @Transactional
    public void updateSessionToken(GuestSession session, String newRefreshToken) {
        String newHash = hashToken(newRefreshToken);
        session.setRefreshTokenHash(newHash);
        session.setExpiresAt(Instant.now().plusMillis(guestSessionDurationMs));
        guestSessionRepository.save(session);
    }

    @Transactional
    public void revokeAllSessions(UUID guestUserId) {
        guestSessionRepository.revokeAllByGuestUserId(guestUserId, Instant.now());
        log.info("All guest sessions revoked for user: {}", guestUserId);
    }

    public String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder(64);
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }
}
