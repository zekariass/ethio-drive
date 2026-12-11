package com.habeshadrive.theorytest.module.auth.domain;

public enum AuthProvider {
    EMAIL("email"),
    GOOGLE("google"),
    APPLE("apple"),
    EMAIL_GOOGLE("email_google"),
    EMAIL_APPLE("email_apple"),
    GUEST("guest"),
    PHONE("phone");

    private final String value;

    AuthProvider(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public boolean isPasswordEnabled() {
        return this == EMAIL || this == EMAIL_GOOGLE || this == EMAIL_APPLE;
    }

    public boolean isGoogleEnabled() {
        return this == GOOGLE || this == EMAIL_GOOGLE;
    }

    public boolean isAppleEnabled() {
        return this == APPLE || this == EMAIL_APPLE;
    }

    public boolean isGuest() {
        return this == GUEST;
    }

    public static AuthProvider fromValue(String value) {
        for (AuthProvider provider : values()) {
            if (provider.value.equalsIgnoreCase(value)) {
                return provider;
            }
        }
        throw new IllegalArgumentException("Unknown auth provider: " + value);
    }
}
