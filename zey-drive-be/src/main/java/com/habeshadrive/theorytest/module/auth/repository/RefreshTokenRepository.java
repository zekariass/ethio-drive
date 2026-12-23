package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {
    
    Optional<RefreshToken> findByTokenAndRevokedFalse(String token);

    /**
     * Extends an active session in one statement. Being conditional, it cannot undo a revocation that
     * commits at the same moment (a load-and-save would write {@code revoked = false} back). Returns 1 if
     * the session was active and belongs to the user, else 0.
     */
    @Modifying
    @Query("UPDATE RefreshToken rt SET rt.expiresAt = :expiresAt WHERE rt.token = :token AND rt.userId = :userId "
            + "AND rt.revoked = false AND rt.expiresAt > :now")
    int extendActive(String token, UUID userId, Instant now, Instant expiresAt);

    @Modifying
    @Query("UPDATE RefreshToken rt SET rt.revoked = true, rt.revokedAt = :revokedAt WHERE rt.token = :token "
            + "AND rt.userId = :userId AND rt.revoked = false")
    int revokeOne(String token, UUID userId, Instant revokedAt);
    
    @Modifying
    @Query("UPDATE RefreshToken rt SET rt.revoked = true, rt.revokedAt = :revokedAt WHERE rt.userId = :userId AND rt.revoked = false")
    void revokeAllByUserId(UUID userId, Instant revokedAt);

    @Modifying
    @Query("UPDATE RefreshToken rt SET rt.revoked = true, rt.revokedAt = :revokedAt WHERE rt.userId = :userId "
            + "AND rt.revoked = false AND rt.token <> :keepToken")
    void revokeAllByUserIdExcept(UUID userId, String keepToken, Instant revokedAt);

    /** True if a revoke-all marker (token starting with the prefix) was written at or after the given time. */
    boolean existsByUserIdAndTokenStartingWithAndRevokedAtGreaterThanEqual(UUID userId, String tokenPrefix, Instant since);
    
    @Modifying
    @Query("DELETE FROM RefreshToken rt WHERE rt.expiresAt < :now")
    void deleteExpiredTokens(Instant now);
}
