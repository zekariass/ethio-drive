package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.TooManyRequestsException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.EmailOtp;
import com.habeshadrive.theorytest.module.auth.dto.request.RequestEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.VerifyEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.auth.dto.response.EmailCodeResponse;
import com.habeshadrive.theorytest.module.auth.repository.EmailOtpRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Email sign-in with a 6-digit code (sent by ZeptoMail): the email twin of {@link PhoneOtpService},
 * with the same rules (code hashed, 10-minute expiry, attempt limit, resend cooldown, hourly limits).
 * A store-review email (AUTH_REVIEW_EMAILS) gets no code: the answer says "password" and the client
 * signs in with POST /auth/login.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailOtpService {

    private final EmailOtpRepository emailOtpRepository;
    private final AuthEmailService authEmailService;
    private final AuthMethodsService authMethodsService;
    private final AuthService authService;

    @Value("${app.auth.email-code.expiry-minutes:10}")
    private long otpExpiryMinutes;

    @Value("${app.auth.email-code.resend-cooldown-seconds:60}")
    private long resendCooldownSeconds;

    @Value("${app.auth.email-code.max-attempts:5}")
    private int maxAttempts;

    @Value("${app.auth.email-code.rate-limit-per-email-per-hour:5}")
    private int rateLimitPerEmailPerHour;

    @Value("${app.auth.email-code.rate-limit-per-ip-per-hour:20}")
    private int rateLimitPerIpPerHour;

    private final SecureRandom secureRandom = new SecureRandom();

    private final Map<String, Instant> lastRequestByEmail = new ConcurrentHashMap<>();
    private final Map<String, RateBucket> emailRequestCounts = new ConcurrentHashMap<>();
    private final Map<String, RateBucket> ipRequestCounts = new ConcurrentHashMap<>();

    @Transactional
    public EmailCodeResponse requestCode(RequestEmailCodeRequest request, String clientIp) {
        authMethodsService.requireEmailCode();
        String email = normalize(request.getEmail());

        // Store-review account: no email, the reviewer types the password instead.
        if (authMethodsService.isReviewEmail(email)) {
            return EmailCodeResponse.builder()
                    .method(EmailCodeResponse.METHOD_PASSWORD)
                    .message("Enter the password for this account.")
                    .resendCooldownSeconds(0)
                    .build();
        }

        enforceResendCooldown(email);
        enforceRateLimits(email, clientIp);

        emailOtpRepository.invalidateActiveOtps(email, Instant.now());
        emailOtpRepository.flush();

        String code = generateCode();
        emailOtpRepository.save(EmailOtp.builder()
                .email(email)
                .otpHash(hash(code))
                .expiresAt(Instant.now().plus(Duration.ofMinutes(otpExpiryMinutes)))
                .attemptCount(0)
                .maxAttempts(maxAttempts)
                .build());

        // Throws when the email could not be sent, so the client shows an error instead of waiting.
        authEmailService.sendLoginCode(email, code, otpExpiryMinutes);

        lastRequestByEmail.put(email, Instant.now());
        log.info("Email sign-in code sent to {}", email);

        return EmailCodeResponse.builder()
                .method(EmailCodeResponse.METHOD_CODE)
                .message("If the address is valid, a code has been sent.")
                .resendCooldownSeconds((int) resendCooldownSeconds)
                .build();
    }

    public long getResendCooldownSeconds() {
        return resendCooldownSeconds;
    }

    /**
     * Checks the code, then signs in (or upgrades the calling guest, or creates the account).
     * Wrong-code errors must not roll back, or the attempt counter would never grow.
     */
    @Transactional(noRollbackFor = {UnauthorizedException.class, TooManyRequestsException.class})
    public AuthResponse verifyCode(VerifyEmailCodeRequest request, UUID currentUserId) {
        authMethodsService.requireEmailCode();
        String email = normalize(request.getEmail());
        String code = request.getCode().trim();

        List<EmailOtp> active = emailOtpRepository.findActiveByEmailForUpdate(email, Instant.now());
        if (active.isEmpty()) {
            throw new UnauthorizedException("Invalid or expired code");
        }
        EmailOtp latest = active.get(0);

        if (latest.getAttemptCount() >= latest.getMaxAttempts()) {
            latest.setConsumedAt(Instant.now());
            emailOtpRepository.save(latest);
            throw new TooManyRequestsException("Too many attempts. Please request a new code.");
        }

        latest.setAttemptCount(latest.getAttemptCount() + 1);
        if (!MessageDigest.isEqual(hash(code).getBytes(StandardCharsets.UTF_8),
                latest.getOtpHash().getBytes(StandardCharsets.UTF_8))) {
            emailOtpRepository.save(latest);
            log.warn("Wrong email code for {}, attempt {}/{}", email, latest.getAttemptCount(), latest.getMaxAttempts());
            throw new UnauthorizedException("Invalid or expired code");
        }

        latest.setConsumedAt(Instant.now());
        emailOtpRepository.save(latest);
        log.info("Email code verified for {}", email);
        return authService.completeEmailSignIn(email, request.getJurisdictionId(), request.getLanguageIds(), currentUserId);
    }

    static String normalize(String email) {
        if (email == null || email.isBlank()) {
            throw new BadRequestException("Email is required");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String generateCode() {
        return String.valueOf(100000 + secureRandom.nextInt(900000));
    }

    static String hash(String code) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }

    private void enforceResendCooldown(String email) {
        Instant last = lastRequestByEmail.get(email);
        if (last != null) {
            long since = Duration.between(last, Instant.now()).getSeconds();
            if (since < resendCooldownSeconds) {
                throw new TooManyRequestsException("Please wait " + (resendCooldownSeconds - since)
                        + " seconds before requesting a new code.");
            }
        }
    }

    private void enforceRateLimits(String email, String clientIp) {
        Instant now = Instant.now();
        Instant oneHourAgo = now.minus(Duration.ofHours(1));

        RateBucket emailBucket = emailRequestCounts.computeIfAbsent(email, k -> new RateBucket());
        emailBucket.evictOlderThan(oneHourAgo);
        if (emailBucket.count() >= rateLimitPerEmailPerHour) {
            throw new TooManyRequestsException("Too many codes requested for this email. Please try again later.");
        }

        if (clientIp != null && !clientIp.isBlank()) {
            RateBucket ipBucket = ipRequestCounts.computeIfAbsent(clientIp, k -> new RateBucket());
            ipBucket.evictOlderThan(oneHourAgo);
            if (ipBucket.count() >= rateLimitPerIpPerHour) {
                throw new TooManyRequestsException("Too many code requests from this network. Please try again later.");
            }
            ipBucket.record(now);
        }
        emailBucket.record(now);
    }

    private static class RateBucket {
        private final List<Instant> timestamps = java.util.Collections.synchronizedList(new java.util.ArrayList<>());

        void record(Instant now) {
            timestamps.add(now);
        }

        void evictOlderThan(Instant cutoff) {
            timestamps.removeIf(t -> t.isBefore(cutoff));
        }

        int count() {
            return timestamps.size();
        }
    }
}
