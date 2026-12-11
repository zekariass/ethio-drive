package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.TooManyRequestsException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.AuthProvider;
import com.habeshadrive.theorytest.module.auth.domain.PhoneOtp;
import com.habeshadrive.theorytest.module.auth.dto.request.RequestOtpRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.VerifyOtpRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.auth.dto.response.PhoneOtpResponse;
import com.habeshadrive.theorytest.module.auth.repository.PhoneOtpRepository;
import com.habeshadrive.theorytest.module.auth.sms.SmsOtpProvider;
import com.habeshadrive.theorytest.module.auth.util.EthiopianPhoneUtils;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class PhoneOtpService {

    private final PhoneOtpRepository phoneOtpRepository;
    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final SmsOtpProvider smsOtpProvider;

    @Value("${app.sms.otp-expiry-minutes:10}")
    private long otpExpiryMinutes;

    @Value("${app.sms.otp-resend-cooldown-seconds:60}")
    private long resendCooldownSeconds;

    @Value("${app.sms.otp-max-attempts:5}")
    private int maxAttempts;

    @Value("${app.sms.otp-rate-limit-per-phone-per-hour:5}")
    private int rateLimitPerPhonePerHour;

    @Value("${app.sms.otp-rate-limit-per-ip-per-hour:20}")
    private int rateLimitPerIpPerHour;

    private final SecureRandom secureRandom = new SecureRandom();

    private final Map<String, Instant> lastRequestByPhone = new ConcurrentHashMap<>();
    private final Map<String, RateBucket> phoneRequestCounts = new ConcurrentHashMap<>();
    private final Map<String, RateBucket> ipRequestCounts = new ConcurrentHashMap<>();

    @Transactional
    public PhoneOtpResponse requestOtp(RequestOtpRequest request, String clientIp) {
        String canonicalPhone = EthiopianPhoneUtils.normalize(request.getPhoneNumber());

        enforceResendCooldown(canonicalPhone);
        enforceRateLimits(canonicalPhone, clientIp);

        // Invalidate previous active OTPs for this phone
        phoneOtpRepository.invalidateActiveOtps(canonicalPhone, Instant.now());
        phoneOtpRepository.flush();

        // Generate cryptographically secure 6-digit OTP
        String otp = generateOtp();
        String otpHash = hashOtp(otp);

        PhoneOtp phoneOtp = PhoneOtp.builder()
                .phoneNumber(canonicalPhone)
                .otpHash(otpHash)
                .expiresAt(Instant.now().plus(Duration.ofMinutes(otpExpiryMinutes)))
                .attemptCount(0)
                .maxAttempts(maxAttempts)
                .build();

        phoneOtpRepository.save(phoneOtp);

        // Send OTP via provider
        smsOtpProvider.sendOtp(canonicalPhone, otp);

        // Record request time for cooldown
        lastRequestByPhone.put(canonicalPhone, Instant.now());

        log.info("OTP requested for phone: {}", canonicalPhone);

        return PhoneOtpResponse.builder()
                .message("If the phone number is valid, an OTP has been sent.")
                .resendCooldownSeconds((int) resendCooldownSeconds)
                .build();
    }

    @Transactional
    public AuthResponse verifyOtp(VerifyOtpRequest request) {
        String canonicalPhone = EthiopianPhoneUtils.normalize(request.getPhoneNumber());
        String otp = request.getOtp().trim();

        // Find active OTPs with pessimistic lock for atomic consumption
        List<PhoneOtp> activeOtps = phoneOtpRepository.findActiveByPhoneNumberForUpdate(canonicalPhone, Instant.now());

        if (activeOtps.isEmpty()) {
            log.warn("No active OTP found for phone: {}", canonicalPhone);
            throw new UnauthorizedException("Invalid or expired OTP");
        }

        // Use the most recent active OTP (list is ordered by createdAt DESC)
        PhoneOtp latestOtp = activeOtps.get(0);

        // Check attempt limit
        if (latestOtp.getAttemptCount() >= latestOtp.getMaxAttempts()) {
            log.warn("OTP attempt limit exceeded for phone: {}", canonicalPhone);
            // Consume the OTP to prevent further attempts
            latestOtp.setConsumedAt(Instant.now());
            phoneOtpRepository.save(latestOtp);
            throw new TooManyRequestsException("Too many OTP attempts. Please request a new OTP.");
        }

        // Increment attempt count
        latestOtp.setAttemptCount(latestOtp.getAttemptCount() + 1);

        // Constant-time comparison of OTP hash
        String providedHash = hashOtp(otp);
        boolean otpMatches = constantTimeHashEquals(providedHash, latestOtp.getOtpHash());

        if (!otpMatches) {
            phoneOtpRepository.save(latestOtp);
            log.warn("Invalid OTP attempt for phone: {}, attempt {}/{}", canonicalPhone, latestOtp.getAttemptCount(), latestOtp.getMaxAttempts());
            throw new UnauthorizedException("Invalid or expired OTP");
        }

        // Consume the OTP atomically
        latestOtp.setConsumedAt(Instant.now());
        phoneOtpRepository.save(latestOtp);

        // Find or create user
        User user = findOrCreateUser(canonicalPhone);

        // Generate tokens
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getId(), user.getEmail(), user.getRole(),
                null, user.getEmailVerified(),
                user.getAuthProvider(), false
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());

        log.info("User authenticated via phone OTP: {}", canonicalPhone);

        return AuthResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .authProvider(user.getAuthProvider())
                .guest(false)
                .emailVerified(user.getEmailVerified())
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .message("Phone authentication successful.")
                .build();
    }

    private User findOrCreateUser(String canonicalPhone) {
        Optional<User> existingUser = userRepository.findActiveByPhoneNumberForUpdate(canonicalPhone);

        if (existingUser.isPresent()) {
            log.info("Existing user found for phone: {}", canonicalPhone);
            return existingUser.get();
        }

        // Create new user automatically
        User newUser = User.builder()
                .phoneNumber(canonicalPhone)
                .authProvider(AuthProvider.PHONE.getValue())
                .isGuest(false)
                .role("student")
                .emailVerified(false)
                .build();

        newUser = userRepository.save(newUser);
        log.info("New user created via phone OTP: phone={}, userId={}", canonicalPhone, newUser.getId());

        return newUser;
    }

    private String generateOtp() {
        int otp = 100000 + secureRandom.nextInt(900000);
        return String.valueOf(otp);
    }

    private String hashOtp(String otp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(otp.getBytes(StandardCharsets.UTF_8));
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

    private boolean constantTimeHashEquals(String hash1, String hash2) {
        if (hash1 == null || hash2 == null) {
            return false;
        }
        byte[] bytes1 = hash1.getBytes(StandardCharsets.UTF_8);
        byte[] bytes2 = hash2.getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(bytes1, bytes2);
    }

    private void enforceResendCooldown(String canonicalPhone) {
        Instant lastRequest = lastRequestByPhone.get(canonicalPhone);
        if (lastRequest != null) {
            long secondsSinceLast = Duration.between(lastRequest, Instant.now()).getSeconds();
            if (secondsSinceLast < resendCooldownSeconds) {
                long remaining = resendCooldownSeconds - secondsSinceLast;
                throw new TooManyRequestsException("Please wait " + remaining + " seconds before requesting a new OTP.");
            }
        }
    }

    private void enforceRateLimits(String canonicalPhone, String clientIp) {
        Instant now = Instant.now();
        Instant oneHourAgo = now.minus(Duration.ofHours(1));

        // Per-phone rate limit
        RateBucket phoneBucket = phoneRequestCounts.computeIfAbsent(canonicalPhone, k -> new RateBucket());
        phoneBucket.evictOlderThan(oneHourAgo);
        if (phoneBucket.count() >= rateLimitPerPhonePerHour) {
            log.warn("Rate limit exceeded for phone: {}", canonicalPhone);
            throw new TooManyRequestsException("Too many OTP requests for this phone number. Please try again later.");
        }

        // Per-IP rate limit
        if (clientIp != null && !clientIp.isBlank()) {
            RateBucket ipBucket = ipRequestCounts.computeIfAbsent(clientIp, k -> new RateBucket());
            ipBucket.evictOlderThan(oneHourAgo);
            if (ipBucket.count() >= rateLimitPerIpPerHour) {
                log.warn("Rate limit exceeded for IP: {}", clientIp);
                throw new TooManyRequestsException("Too many OTP requests from this IP. Please try again later.");
            }
            ipBucket.record(now);
        }

        phoneBucket.record(now);
    }

    private static class RateBucket {
        private final java.util.List<Instant> timestamps = java.util.Collections.synchronizedList(new java.util.ArrayList<>());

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
