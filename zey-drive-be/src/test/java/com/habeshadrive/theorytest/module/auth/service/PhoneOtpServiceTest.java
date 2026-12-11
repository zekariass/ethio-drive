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
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("PhoneOtpService")
class PhoneOtpServiceTest {

    @Mock private PhoneOtpRepository phoneOtpRepository;
    @Mock private UserRepository userRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private SmsOtpProvider smsOtpProvider;

    @InjectMocks
    private PhoneOtpService phoneOtpService;

    private static final String CANONICAL_PHONE = "251912345678";
    private static final String CLIENT_IP = "192.168.1.1";

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(phoneOtpService, "otpExpiryMinutes", 10L);
        ReflectionTestUtils.setField(phoneOtpService, "resendCooldownSeconds", 60L);
        ReflectionTestUtils.setField(phoneOtpService, "maxAttempts", 5);
        ReflectionTestUtils.setField(phoneOtpService, "rateLimitPerPhonePerHour", 5);
        ReflectionTestUtils.setField(phoneOtpService, "rateLimitPerIpPerHour", 20);
    }

    // ========== Request OTP ==========

    @Nested
    @DisplayName("requestOtp()")
    class RequestOtp {

        @Test
        @DisplayName("should generate OTP, store hash, and send via provider")
        void shouldGenerateAndSendOtp() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .build();

            PhoneOtpResponse response = phoneOtpService.requestOtp(request, CLIENT_IP);

            assertThat(response.getMessage()).isNotBlank();
            assertThat(response.getResendCooldownSeconds()).isEqualTo(60);

            ArgumentCaptor<PhoneOtp> otpCaptor = ArgumentCaptor.forClass(PhoneOtp.class);
            verify(phoneOtpRepository).save(otpCaptor.capture());
            PhoneOtp savedOtp = otpCaptor.getValue();

            assertThat(savedOtp.getPhoneNumber()).isEqualTo(CANONICAL_PHONE);
            assertThat(savedOtp.getOtpHash()).hasSize(64);
            assertThat(savedOtp.getExpiresAt()).isAfter(Instant.now());
            assertThat(savedOtp.getConsumedAt()).isNull();
            assertThat(savedOtp.getAttemptCount()).isZero();

            verify(smsOtpProvider).sendOtp(eq(CANONICAL_PHONE), anyString());
            verify(phoneOtpRepository).invalidateActiveOtps(eq(CANONICAL_PHONE), any());
        }

        @Test
        @DisplayName("should invalidate previous active OTPs before creating new one")
        void shouldInvalidatePreviousOtps() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("+251912345678")
                    .build();

            phoneOtpService.requestOtp(request, CLIENT_IP);

            verify(phoneOtpRepository).invalidateActiveOtps(eq(CANONICAL_PHONE), any());
            verify(phoneOtpRepository).flush();
        }

        @Test
        @DisplayName("should reject non-Ethiopian phone numbers")
        void shouldRejectNonEthiopian() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("+1234567890")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.requestOtp(request, CLIENT_IP))
                    .isInstanceOf(BadRequestException.class);

            verify(phoneOtpRepository, never()).save(any());
            verify(smsOtpProvider, never()).sendOtp(any(), any());
        }

        @Test
        @DisplayName("should enforce resend cooldown")
        void shouldEnforceResendCooldown() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .build();

            phoneOtpService.requestOtp(request, CLIENT_IP);

            // Immediate second request should be blocked by cooldown
            assertThatThrownBy(() -> phoneOtpService.requestOtp(request, CLIENT_IP))
                    .isInstanceOf(TooManyRequestsException.class);

            verify(phoneOtpRepository, times(1)).save(any(PhoneOtp.class));
            verify(smsOtpProvider, times(1)).sendOtp(any(), any());
        }

        @Test
        @DisplayName("should enforce per-phone rate limit")
        void shouldEnforcePhoneRateLimit() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .build();

            // Exhaust the rate limit (5 per hour); each request also needs cooldown bypass
            // But cooldown will block after first. We need to test rate limit independently.
            // Make first request
            phoneOtpService.requestOtp(request, CLIENT_IP);

            // Manually clear cooldown to simulate time passing
            ReflectionTestUtils.setField(phoneOtpService, "resendCooldownSeconds", 0L);

            // Now we can make more requests quickly
            for (int i = 0; i < 4; i++) {
                phoneOtpService.requestOtp(request, CLIENT_IP);
            }

            // 6th request should be rate-limited
            assertThatThrownBy(() -> phoneOtpService.requestOtp(request, CLIENT_IP))
                    .isInstanceOf(TooManyRequestsException.class);
        }

        @Test
        @DisplayName("should return generic success without revealing user existence")
        void shouldReturnGenericSuccess() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .build();

            PhoneOtpResponse response = phoneOtpService.requestOtp(request, CLIENT_IP);

            assertThat(response.getMessage()).contains("If the phone number is valid");
        }
    }

    // ========== Verify OTP ==========

    @Nested
    @DisplayName("verifyOtp()")
    class VerifyOtp {

        @Test
        @DisplayName("should authenticate existing user with valid OTP")
        void shouldAuthenticateExistingUser() {
            String otp = "123456";
            String otpHash = hashSha256(otp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(otpHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(0)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            User existingUser = User.builder()
                    .id(UUID.randomUUID())
                    .phoneNumber(CANONICAL_PHONE)
                    .authProvider(AuthProvider.PHONE.getValue())
                    .role("student")
                    .isGuest(false)
                    .emailVerified(false)
                    .build();

            when(userRepository.findActiveByPhoneNumberForUpdate(CANONICAL_PHONE))
                    .thenReturn(Optional.of(existingUser));
            when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean()))
                    .thenReturn("access-token");
            when(jwtTokenProvider.generateRefreshToken(any()))
                    .thenReturn("refresh-token");

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp(otp)
                    .build();

            AuthResponse response = phoneOtpService.verifyOtp(request);

            assertThat(response.getUserId()).isEqualTo(existingUser.getId());
            assertThat(response.getAuthProvider()).isEqualTo(AuthProvider.PHONE.getValue());
            assertThat(response.getAccessToken()).isEqualTo("access-token");
            assertThat(response.getRefreshToken()).isEqualTo("refresh-token");
            assertThat(response.isGuest()).isFalse();

            verify(phoneOtpRepository).save(argThat(o -> o.getConsumedAt() != null));
            verify(userRepository, never()).save(any());
        }

        @Test
        @DisplayName("should create new user when no existing user found")
        void shouldCreateNewUser() {
            String otp = "654321";
            String otpHash = hashSha256(otp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(otpHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(0)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            when(userRepository.findActiveByPhoneNumberForUpdate(CANONICAL_PHONE))
                    .thenReturn(Optional.empty());

            User newUser = User.builder()
                    .id(UUID.randomUUID())
                    .phoneNumber(CANONICAL_PHONE)
                    .authProvider(AuthProvider.PHONE.getValue())
                    .role("student")
                    .isGuest(false)
                    .emailVerified(false)
                    .build();

            when(userRepository.save(any(User.class))).thenReturn(newUser);
            when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean()))
                    .thenReturn("access-token");
            when(jwtTokenProvider.generateRefreshToken(any()))
                    .thenReturn("refresh-token");

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp(otp)
                    .build();

            AuthResponse response = phoneOtpService.verifyOtp(request);

            assertThat(response.getUserId()).isEqualTo(newUser.getId());
            assertThat(response.getAuthProvider()).isEqualTo(AuthProvider.PHONE.getValue());

            ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
            verify(userRepository).save(userCaptor.capture());
            User savedUser = userCaptor.getValue();

            assertThat(savedUser.getPhoneNumber()).isEqualTo(CANONICAL_PHONE);
            assertThat(savedUser.getAuthProvider()).isEqualTo(AuthProvider.PHONE.getValue());
            assertThat(savedUser.getRole()).isEqualTo("student");
            assertThat(savedUser.getIsGuest()).isFalse();
        }

        @Test
        @DisplayName("should reject invalid OTP")
        void shouldRejectInvalidOtp() {
            String correctOtp = "111111";
            String correctHash = hashSha256(correctOtp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(correctHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(0)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp("999999")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(UnauthorizedException.class);

            verify(phoneOtpRepository).save(argThat(o -> o.getAttemptCount() == 1 && o.getConsumedAt() == null));
            verify(userRepository, never()).save(any());
        }

        @Test
        @DisplayName("should reject expired OTP")
        void shouldRejectExpiredOtp() {
            // No active OTPs because the query filters by expiresAt > now
            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of());

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp("123456")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(UnauthorizedException.class);
        }

        @Test
        @DisplayName("should reject reused (consumed) OTP")
        void shouldRejectReusedOtp() {
            // Consumed OTPs won't appear in the active query
            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of());

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp("123456")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(UnauthorizedException.class);
        }

        @Test
        @DisplayName("should enforce attempt limit")
        void shouldEnforceAttemptLimit() {
            String otp = "123456";
            String otpHash = hashSha256(otp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(otpHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(5)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp(otp)
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(TooManyRequestsException.class);

            // OTP should be consumed to prevent further attempts
            verify(phoneOtpRepository).save(argThat(o -> o.getConsumedAt() != null));
            verify(userRepository, never()).save(any());
        }

        @Test
        @DisplayName("should consume OTP atomically after successful verification")
        void shouldConsumeOtpAtomically() {
            String otp = "123456";
            String otpHash = hashSha256(otp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(otpHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(0)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            User existingUser = User.builder()
                    .id(UUID.randomUUID())
                    .phoneNumber(CANONICAL_PHONE)
                    .authProvider(AuthProvider.PHONE.getValue())
                    .role("student")
                    .build();

            when(userRepository.findActiveByPhoneNumberForUpdate(CANONICAL_PHONE))
                    .thenReturn(Optional.of(existingUser));
            when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean()))
                    .thenReturn("access-token");
            when(jwtTokenProvider.generateRefreshToken(any()))
                    .thenReturn("refresh-token");

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp(otp)
                    .build();

            phoneOtpService.verifyOtp(request);

            verify(phoneOtpRepository).save(argThat(o -> o.getConsumedAt() != null));
        }

        @Test
        @DisplayName("should increment attempt count on wrong OTP")
        void shouldIncrementAttemptCount() {
            String correctOtp = "123456";
            String correctHash = hashSha256(correctOtp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(correctHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(2)
                    .maxAttempts(5)
                    .build();

            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp("000000")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(UnauthorizedException.class);

            verify(phoneOtpRepository).save(argThat(o -> o.getAttemptCount() == 3));
        }

        @Test
        @DisplayName("should reject non-Ethiopian phone in verify")
        void shouldRejectNonEthiopianInVerify() {
            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("+1234567890")
                    .otp("123456")
                    .build();

            assertThatThrownBy(() -> phoneOtpService.verifyOtp(request))
                    .isInstanceOf(BadRequestException.class);
        }
    }

    // ========== Concurrent Verification ==========

    @Nested
    @DisplayName("concurrent verification")
    class ConcurrentVerification {

        @Test
        @DisplayName("should use pessimistic lock when verifying OTP")
        void shouldUsePessimisticLock() {
            String otp = "123456";
            String otpHash = hashSha256(otp);

            PhoneOtp phoneOtp = PhoneOtp.builder()
                    .id(1L)
                    .phoneNumber(CANONICAL_PHONE)
                    .otpHash(otpHash)
                    .expiresAt(Instant.now().plus(Duration.ofMinutes(5)))
                    .attemptCount(0)
                    .maxAttempts(5)
                    .build();

            // The service should call findActiveByPhoneNumberForUpdate (with lock)
            when(phoneOtpRepository.findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any()))
                    .thenReturn(List.of(phoneOtp));

            User existingUser = User.builder()
                    .id(UUID.randomUUID())
                    .phoneNumber(CANONICAL_PHONE)
                    .authProvider(AuthProvider.PHONE.getValue())
                    .role("student")
                    .build();

            when(userRepository.findActiveByPhoneNumberForUpdate(CANONICAL_PHONE))
                    .thenReturn(Optional.of(existingUser));
            when(jwtTokenProvider.generateAccessToken(any(), any(), any(), any(), anyBoolean(), any(), anyBoolean()))
                    .thenReturn("access-token");
            when(jwtTokenProvider.generateRefreshToken(any()))
                    .thenReturn("refresh-token");

            VerifyOtpRequest request = VerifyOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .otp(otp)
                    .build();

            phoneOtpService.verifyOtp(request);

            // Verify the locked query was used
            verify(phoneOtpRepository).findActiveByPhoneNumberForUpdate(eq(CANONICAL_PHONE), any());
            verify(phoneOtpRepository, never()).findActiveByPhoneNumber(any(), any());
        }
    }

    // ========== Dummy Provider Behavior ==========

    @Nested
    @DisplayName("dummy provider behavior")
    class DummyProviderBehavior {

        @Test
        @DisplayName("should call smsOtpProvider.sendOtp with canonical phone and 6-digit OTP")
        void shouldCallSmsProvider() {
            RequestOtpRequest request = RequestOtpRequest.builder()
                    .phoneNumber("0912345678")
                    .build();

            phoneOtpService.requestOtp(request, CLIENT_IP);

            ArgumentCaptor<String> phoneCaptor = ArgumentCaptor.forClass(String.class);
            ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
            verify(smsOtpProvider).sendOtp(phoneCaptor.capture(), otpCaptor.capture());

            assertThat(phoneCaptor.getValue()).isEqualTo(CANONICAL_PHONE);
            assertThat(otpCaptor.getValue()).hasSize(6);
            assertThat(otpCaptor.getValue()).matches("\\d{6}");
        }
    }

    // ========== Helper ==========

    private String hashSha256(String input) {
        try {
            java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder(64);
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
