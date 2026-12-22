package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.AuthMethodDisabledException;
import com.habeshadrive.theorytest.common.exception.TooManyRequestsException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.auth.domain.EmailOtp;
import com.habeshadrive.theorytest.module.auth.dto.request.RequestEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.request.VerifyEmailCodeRequest;
import com.habeshadrive.theorytest.module.auth.dto.response.AuthResponse;
import com.habeshadrive.theorytest.module.auth.dto.response.EmailCodeResponse;
import com.habeshadrive.theorytest.module.auth.repository.EmailOtpRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("EmailOtpService")
class EmailOtpServiceTest {

    @Mock private EmailOtpRepository emailOtpRepository;
    @Mock private AuthEmailService authEmailService;
    @Mock private AuthMethodsService authMethodsService;
    @Mock private AuthService authService;

    @InjectMocks
    private EmailOtpService service;

    private static final String IP = "10.0.0.1";

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "otpExpiryMinutes", 10L);
        ReflectionTestUtils.setField(service, "resendCooldownSeconds", 60L);
        ReflectionTestUtils.setField(service, "maxAttempts", 5);
        ReflectionTestUtils.setField(service, "rateLimitPerEmailPerHour", 5);
        ReflectionTestUtils.setField(service, "rateLimitPerIpPerHour", 20);
    }

    private static RequestEmailCodeRequest req(String email) {
        return RequestEmailCodeRequest.builder().email(email).build();
    }

    private static EmailOtp active(String code, int attempts) {
        return EmailOtp.builder().id(1L).email("learner@example.com").otpHash(EmailOtpService.hash(code))
                .expiresAt(Instant.now().plusSeconds(300)).attemptCount(attempts).maxAttempts(5).build();
    }

    @Test
    @DisplayName("sends a 6-digit code to the normalised address and stores only its hash")
    void sendsCodeAndStoresHash() {
        EmailCodeResponse r = service.requestCode(req("  Learner@Example.COM "), IP);

        assertThat(r.getMethod()).isEqualTo("code");
        assertThat(r.getResendCooldownSeconds()).isEqualTo(60);
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(authEmailService).sendLoginCode(eq("learner@example.com"), code.capture(), eq(10L));
        assertThat(code.getValue()).matches("\\d{6}");
        ArgumentCaptor<EmailOtp> saved = ArgumentCaptor.forClass(EmailOtp.class);
        verify(emailOtpRepository).save(saved.capture());
        assertThat(saved.getValue().getEmail()).isEqualTo("learner@example.com");
        assertThat(saved.getValue().getOtpHash()).isEqualTo(EmailOtpService.hash(code.getValue()));
        assertThat(saved.getValue().getOtpHash()).doesNotContain(code.getValue());
        verify(emailOtpRepository).invalidateActiveOtps(eq("learner@example.com"), any());
    }

    @Test
    @DisplayName("a store-review email gets method=password and no email is sent")
    void reviewEmailGetsPasswordAndNoMail() {
        when(authMethodsService.isReviewEmail("review@zeydrive.com")).thenReturn(true);

        EmailCodeResponse r = service.requestCode(req("Review@ZeyDrive.com"), IP);

        assertThat(r.getMethod()).isEqualTo("password");
        verifyNoInteractions(authEmailService);
        verify(emailOtpRepository, never()).save(any());
    }

    @Test
    @DisplayName("a second request within the cooldown is refused")
    void cooldown() {
        service.requestCode(req("learner@example.com"), IP);
        assertThatThrownBy(() -> service.requestCode(req("learner@example.com"), IP))
                .isInstanceOf(TooManyRequestsException.class)
                .hasMessageContaining("seconds before requesting a new code");
    }

    @Test
    @DisplayName("nothing is sent when email-code sign-in is switched off")
    void switchedOff() {
        doThrow(new AuthMethodDisabledException("emailCode", "off")).when(authMethodsService).requireEmailCode();
        assertThatThrownBy(() -> service.requestCode(req("learner@example.com"), IP))
                .isInstanceOf(AuthMethodDisabledException.class);
        verifyNoInteractions(authEmailService);
    }

    @Test
    @DisplayName("the right code signs in and consumes the code")
    void rightCodeSignsIn() {
        EmailOtp otp = active("123456", 0);
        when(emailOtpRepository.findActiveByEmailForUpdate(eq("learner@example.com"), any())).thenReturn(List.of(otp));
        when(authService.completeEmailSignIn(eq("learner@example.com"), any(), any(), any()))
                .thenReturn(AuthResponse.builder().accessToken("a").refreshToken("r").build());

        AuthResponse r = service.verifyCode(VerifyEmailCodeRequest.builder()
                .email("Learner@example.com").code(" 123456 ").build(), null);

        assertThat(r.getAccessToken()).isEqualTo("a");
        assertThat(otp.getConsumedAt()).isNotNull();
        assertThat(otp.getAttemptCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("a wrong code counts an attempt and does not sign in")
    void wrongCode() {
        EmailOtp otp = active("123456", 0);
        when(emailOtpRepository.findActiveByEmailForUpdate(eq("learner@example.com"), any())).thenReturn(List.of(otp));

        assertThatThrownBy(() -> service.verifyCode(VerifyEmailCodeRequest.builder()
                .email("learner@example.com").code("654321").build(), null))
                .isInstanceOf(UnauthorizedException.class);
        assertThat(otp.getAttemptCount()).isEqualTo(1);
        assertThat(otp.getConsumedAt()).isNull();
        verify(authService, never()).completeEmailSignIn(any(), any(), any(), any());
    }

    @Test
    @DisplayName("after the attempt limit even the right code is refused")
    void attemptLimit() {
        EmailOtp otp = active("123456", 5);
        when(emailOtpRepository.findActiveByEmailForUpdate(eq("learner@example.com"), any())).thenReturn(List.of(otp));

        assertThatThrownBy(() -> service.verifyCode(VerifyEmailCodeRequest.builder()
                .email("learner@example.com").code("123456").build(), null))
                .isInstanceOf(TooManyRequestsException.class);
        assertThat(otp.getConsumedAt()).isNotNull();
        verify(authService, never()).completeEmailSignIn(any(), any(), any(), any());
    }

    @Test
    @DisplayName("no active code: refused")
    void noCode() {
        when(emailOtpRepository.findActiveByEmailForUpdate(any(), any())).thenReturn(List.of());
        assertThatThrownBy(() -> service.verifyCode(VerifyEmailCodeRequest.builder()
                .email("learner@example.com").code("123456").build(), null))
                .isInstanceOf(UnauthorizedException.class);
    }
}
