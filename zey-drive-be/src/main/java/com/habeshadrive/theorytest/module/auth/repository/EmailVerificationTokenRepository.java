package com.habeshadrive.theorytest.module.auth.repository;

import com.habeshadrive.theorytest.module.auth.domain.EmailVerificationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmailVerificationTokenRepository extends JpaRepository<EmailVerificationToken, Long> {
    
    Optional<EmailVerificationToken> findByTokenAndUsedFalse(String token);
    
    Optional<EmailVerificationToken> findByTokenAndUsedFalseAndExpiresAtAfter(String token, Instant now);
    
    @Modifying
    @Query("UPDATE EmailVerificationToken evt SET evt.used = true, evt.usedAt = :usedAt WHERE evt.token = :token")
    void markTokenAsUsed(String token, Instant usedAt);
    
    @Modifying
    @Query("DELETE FROM EmailVerificationToken evt WHERE evt.expiresAt < :now")
    void deleteExpiredTokens(Instant now);
    
    void deleteByExpiresAtBefore(Instant now);
    
    @Modifying
    @Query("DELETE FROM EmailVerificationToken evt WHERE evt.userId = :userId AND evt.used = false")
    void deleteUnusedTokensByUserId(UUID userId);

    @Modifying
    @Query("UPDATE EmailVerificationToken evt SET evt.userId = :newUserId WHERE evt.userId = :oldUserId")
    int updateUserIdByUserId(@Param("oldUserId") UUID oldUserId, @Param("newUserId") UUID newUserId);
}