package com.habeshadrive.theorytest.module.payment.domain;

/**
 * Payment provider / billing platform for subscriptions and purchases.
 * Used across entitlements, payments, and webhook events.
 */
public enum PaymentProvider {
    ARIFPAY("arifpay"),
    CHAPA("chapa"),
    MANUAL_TRANSFER("manual_transfer"),
    VERIFY_ET("verify_et"),
    VERITAS("veritas");

    private final String value;

    PaymentProvider(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    /**
     * Parse a provider string (case-insensitive) to a PaymentProvider enum.
     * Defaults to CHAPA for null/unknown values.
     */
    public static PaymentProvider fromValue(String value) {
        if (value == null || value.isBlank()) {
            return CHAPA;
        }
        for (PaymentProvider provider : values()) {
            if (provider.value.equalsIgnoreCase(value)) {
                return provider;
            }
        }
        // Fallback: try enum name directly
        try {
            return valueOf(value.toUpperCase());
        } catch (IllegalArgumentException e) {
            return CHAPA;
        }
    }
}
