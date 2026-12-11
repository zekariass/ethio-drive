package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.auth.domain.EmailVerificationToken;
import com.habeshadrive.theorytest.module.auth.domain.PasswordResetToken;
import com.habeshadrive.theorytest.module.auth.repository.EmailVerificationTokenRepository;
import com.habeshadrive.theorytest.module.auth.repository.PasswordResetTokenRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailVerificationService {
    
    private final EmailVerificationTokenRepository emailVerificationTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final UserRepository userRepository;
    
    @Value("${app.auth.password-reset-token-expiry-minutes:30}")
    private int passwordResetTokenExpiryMinutes;
    
    @Transactional
    public String createEmailVerificationToken(UUID userId) {
        String token = UUID.randomUUID().toString();
        
        EmailVerificationToken verificationToken = EmailVerificationToken.builder()
                .userId(userId)
                .token(token)
                .expiresAt(Instant.now().plus(24, ChronoUnit.HOURS))
                .used(false)
                .build();
        
        emailVerificationTokenRepository.save(verificationToken);
        
        log.info("Created email verification token for user: {}", userId);
        return token;
    }
    
    @Transactional
    public void verifyEmail(String token) {
        EmailVerificationToken verificationToken = emailVerificationTokenRepository
                .findByTokenAndUsedFalse(token)
                .orElseThrow(() -> new BadRequestException("Invalid or expired verification token"));
        
        if (verificationToken.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("Verification token has expired");
        }
        
        User user = userRepository.findByIdAndDeletedAtIsNull(verificationToken.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        
        user.setEmailVerified(true);
        userRepository.save(user);
        
        verificationToken.setUsed(true);
        verificationToken.setUsedAt(Instant.now());
        emailVerificationTokenRepository.save(verificationToken);
        
        log.info("Email verified for user: {}", user.getEmail());
    }
    
    @Transactional
    public String createPasswordResetToken(UUID userId) {
        String token = UUID.randomUUID().toString();
        
        PasswordResetToken resetToken = PasswordResetToken.builder()
                .userId(userId)
                .token(token)
                .expiresAt(Instant.now().plus(passwordResetTokenExpiryMinutes, ChronoUnit.MINUTES))
                .used(false)
                .build();
        
        passwordResetTokenRepository.save(resetToken);
        
        log.info("Created password reset token for user: {} (expires in {} minutes)", userId, passwordResetTokenExpiryMinutes);
        return token;
    }
    
    @Transactional
    public UUID validatePasswordResetToken(String token) {
        PasswordResetToken resetToken = passwordResetTokenRepository
                .findByTokenAndUsedFalse(token)
                .orElseThrow(() -> new BadRequestException("Invalid or expired reset token"));
        
        if (resetToken.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("Reset token has expired");
        }
        
        return resetToken.getUserId();
    }
    
    @Transactional
    public void markPasswordResetTokenAsUsed(String token) {
        PasswordResetToken resetToken = passwordResetTokenRepository
                .findByTokenAndUsedFalse(token)
                .orElseThrow(() -> new BadRequestException("Invalid reset token"));
        
        resetToken.setUsed(true);
        resetToken.setUsedAt(Instant.now());
        passwordResetTokenRepository.save(resetToken);
    }
    
    @Transactional
    public void deleteExpiredTokens() {
        Instant now = Instant.now();
        emailVerificationTokenRepository.deleteByExpiresAtBefore(now);
        passwordResetTokenRepository.deleteByExpiresAtBefore(now);
        log.info("Deleted expired tokens");
    }
}
