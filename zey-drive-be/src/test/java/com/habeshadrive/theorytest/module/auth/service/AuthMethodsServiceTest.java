package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.AuthMethodDisabledException;
import com.habeshadrive.theorytest.module.auth.config.AuthMethodsProperties;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthMethodsServiceTest {

    @Test
    void defaultsArePhoneGoogleAppleOnGuestAndEmailOff() {
        var view = new AuthMethodsService(new AuthMethodsProperties()).publicView(60);
        assertThat(view).containsEntry("phone", true).containsEntry("google", true).containsEntry("apple", true)
                .containsEntry("guest", false).containsEntry("email", false).containsEntry("emailCode", true);
    }

    @Test
    void emailCodeCanBeTurnedOff() {
        var props = new AuthMethodsProperties();
        props.setEmailCode(false);
        var svc = new AuthMethodsService(props);
        assertThat(svc.publicView(60)).containsEntry("emailCode", false);
        assertThatThrownBy(svc::requireEmailCode).isInstanceOf(AuthMethodDisabledException.class);
        assertThatCode(() -> new AuthMethodsService(new AuthMethodsProperties()).requireEmailCode()).doesNotThrowAnyException();
    }

    @Test
    void emailOffStillLetsStaffSignIn() {
        var svc = new AuthMethodsService(new AuthMethodsProperties());
        assertThatCode(() -> svc.requireEmailFor("admin")).doesNotThrowAnyException();
        assertThatCode(() -> svc.requireEmailFor("data_entry")).doesNotThrowAnyException();
        assertThatThrownBy(() -> svc.requireEmailFor("student")).isInstanceOf(AuthMethodDisabledException.class);
        assertThatThrownBy(svc::requireEmail).isInstanceOf(AuthMethodDisabledException.class);
    }

    @Test
    void reviewEmailMaySignInAndRegisterWhileLearnerEmailIsOff() {
        var props = new AuthMethodsProperties();
        props.setReviewEmails(java.util.List.of("review@example.test"));
        var svc = new AuthMethodsService(props);
        // the listed email is allowed (case and spaces do not matter), as a learner and for sign-up
        assertThatCode(() -> svc.requireEmailFor("student", "Review@Example.test ")).doesNotThrowAnyException();
        assertThatCode(() -> svc.requireEmailFor(null, "review@example.test")).doesNotThrowAnyException();
        // any other learner email is still refused, and email stays off for everyone else
        assertThatThrownBy(() -> svc.requireEmailFor("student", "someone@example.test"))
                .isInstanceOf(AuthMethodDisabledException.class);
        assertThatThrownBy(() -> svc.requireEmailFor(null, "someone@example.test"))
                .isInstanceOf(AuthMethodDisabledException.class);
        assertThatThrownBy(() -> svc.requireEmailFor(null, null)).isInstanceOf(AuthMethodDisabledException.class);
        assertThat(svc.publicView(60)).containsEntry("email", false);
    }

    @Test
    void noReviewEmailsByDefault() {
        var svc = new AuthMethodsService(new AuthMethodsProperties());
        assertThat(svc.isReviewEmail("review@example.test")).isFalse();
        assertThat(svc.isReviewEmail(null)).isFalse();
    }

    @Test
    void guestCanBeTurnedOff() {
        var props = new AuthMethodsProperties();
        props.setGuest(false);
        assertThatThrownBy(() -> new AuthMethodsService(props).requireGuest())
                .isInstanceOf(AuthMethodDisabledException.class)
                .hasMessageContaining("Guest access is not available");
    }
}
