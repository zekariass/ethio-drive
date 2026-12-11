package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {
    
    Optional<PasswordResetToken> findByTokenAndUsedFalse(String token);
    
    Optional<PasswordResetToken> findByTokenAndUsedFalseAndExpiresAtAfter(String token, Instant now);
    
    @Modifying
    @Query("UPDATE PasswordResetToken prt SET prt.used = true, prt.usedAt = :usedAt WHERE prt.token = :token")
    void markTokenAsUsed(String token, Instant usedAt);
    
    @Modifying
    @Query("DELETE FROM PasswordResetToken prt WHERE prt.expiresAt < :now")
    void deleteExpiredTokens(Instant now);
    
    void deleteByExpiresAtBefore(Instant now);
    
    @Modifying
    @Query("DELETE FROM PasswordResetToken prt WHERE prt.userId = :userId AND prt.used = false")
    void deleteUnusedTokensByUserId(UUID userId);
}