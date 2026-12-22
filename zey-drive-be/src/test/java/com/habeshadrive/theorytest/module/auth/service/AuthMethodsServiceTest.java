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
                .containsEntry("guest", false).containsEntry("email", false);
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
    void guestCanBeTurnedOff() {
        var props = new AuthMethodsProperties();
        props.setGuest(false);
        assertThatThrownBy(() -> new AuthMethodsService(props).requireGuest())
                .isInstanceOf(AuthMethodDisabledException.class)
                .hasMessageContaining("Guest access is not available");
    }
}
