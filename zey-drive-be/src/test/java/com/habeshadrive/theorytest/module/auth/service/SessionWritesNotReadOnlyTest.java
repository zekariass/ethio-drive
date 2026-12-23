package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.module.admin.service.AdminUserService;
import com.habeshadrive.theorytest.module.user.service.UserProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Transactional;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Every entry point that starts, renews or revokes a sign-in session writes to {@code refresh_tokens}, so it
 * must not run in a read-only transaction (the session service joins the caller's transaction). A read-only
 * {@code login} once made every email/password sign-in fail with a 500 in production; unit tests with mocked
 * repositories cannot see that, so this checks the annotations instead.
 */
class SessionWritesNotReadOnlyTest {

    private static final Map<Class<?>, List<String>> SESSION_WRITERS = Map.of(
            AuthService.class, List.of("register", "login", "refreshToken", "logout", "resetPassword",
                    "changePassword", "upgradeGuestAccount", "googleLogin", "appleLogin",
                    "completePhoneSignIn", "completeEmailSignIn"),
            PhoneOtpService.class, List.of("verifyOtp"),
            EmailOtpService.class, List.of("verifyCode"),
            AdminUserService.class, List.of("updateUserStatus"),
            UserProfileService.class, List.of("changePassword"));

    @Test
    void sessionWritingMethodsAreTransactionalAndWritable() {
        SESSION_WRITERS.forEach((type, names) -> names.forEach(name -> {
            List<Method> methods = Arrays.stream(type.getDeclaredMethods())
                    .filter(m -> m.getName().equals(name))
                    .toList();
            assertThat(methods).as(type.getSimpleName() + "." + name + " exists").isNotEmpty();
            for (Method m : methods) {
                Transactional tx = m.getAnnotation(Transactional.class);
                if (tx == null) {
                    tx = type.getAnnotation(Transactional.class);
                }
                assertThat(tx).as(type.getSimpleName() + "." + name + " is transactional").isNotNull();
                assertThat(tx.readOnly()).as(type.getSimpleName() + "." + name + " is not read-only").isFalse();
            }
        }));
    }
}
