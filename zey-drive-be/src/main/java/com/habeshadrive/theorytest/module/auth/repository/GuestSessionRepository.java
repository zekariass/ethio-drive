package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.GuestSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GuestSessionRepository extends JpaRepository<GuestSession, Long> {

    Optional<GuestSession> findByRefreshTokenHashAndRevokedAtIsNull(String refreshTokenHash);

    @Modifying
    @Query("UPDATE GuestSession gs SET gs.revokedAt = :revokedAt WHERE gs.guestUserId = :guestUserId AND gs.revokedAt IS NULL")
    void revokeAllByGuestUserId(UUID guestUserId, Instant revokedAt);

    Optional<GuestSession> findFirstByGuestUserIdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID guestUserId);
}
