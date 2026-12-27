package com.habeshadrive.theorytest.module.auth.service;

import com.habeshadrive.theorytest.common.exception.AuthMethodDisabledException;
import com.habeshadrive.theorytest.module.auth.config.AuthMethodsProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** Checks and publishes which sign-in methods are switched on. */
@Service
@RequiredArgsConstructor
public class AuthMethodsService {

    /** Roles the API always accepts email + password from (everyone with backoffice access). */
    public static final Set<String> STAFF_ROLES = Set.of("admin", "data_entry", "co_owner");

    private final AuthMethodsProperties props;

    public Map<String, Object> publicView(int otpResendCooldownSeconds) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("phone", props.isPhone());
        m.put("google", props.isGoogle());
        m.put("apple", props.isApple());
        m.put("email", props.isEmail());
        m.put("emailCode", props.isEmailCode());
        m.put("guest", props.isGuest());
        m.put("otpLength", 6);
        m.put("otpResendCooldownSeconds", otpResendCooldownSeconds);
        return m;
    }

    public boolean emailEnabled() {
        return props.isEmail();
    }

    public void requirePhone() {
        if (!props.isPhone()) throw new AuthMethodDisabledException("phone", "Phone sign-in is not available.");
    }

    public void requireGoogle() {
        if (!props.isGoogle()) throw new AuthMethodDisabledException("google", "Google sign-in is not available.");
    }

    public void requireApple() {
        if (!props.isApple()) throw new AuthMethodDisabledException("apple", "Apple sign-in is not available.");
    }

    public void requireGuest() {
        if (!props.isGuest()) {
            throw new AuthMethodDisabledException("guest", "Guest access is not available. Please sign in with your phone number, Google or Apple.");
        }
    }

    public void requireEmailCode() {
        if (!props.isEmailCode()) {
            throw new AuthMethodDisabledException("emailCode", "Email sign-in is not available. Please use your phone number or Google.");
        }
    }

    public void requireEmail() {
        if (!props.isEmail()) {
            throw new AuthMethodDisabledException("email", "Email sign-in is not available. Please use your phone number, Google or Apple.");
        }
    }

    /** True when this email is a store-review account (AUTH_REVIEW_EMAILS). */
    public boolean isReviewEmail(String email) {
        if (email == null || props.getReviewEmails() == null) return false;
        String e = email.trim();
        return !e.isEmpty() && props.getReviewEmails().stream().anyMatch(r -> r != null && r.trim().equalsIgnoreCase(e));
    }

    /** Like {@link #requireEmailFor(String)}, but a store-review email is always allowed. */
    public void requireEmailFor(String role, String email) {
        if (isReviewEmail(email)) return;
        requireEmailFor(role);
    }

    /** Email login stays open for staff even when learner email sign-in is off. */
    public void requireEmailFor(String role) {
        if (!props.isEmail() && (role == null || !STAFF_ROLES.contains(role.toLowerCase()))) {
            requireEmail();
        }
    }
}
