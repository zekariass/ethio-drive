package com.habeshadrive.theorytest.module.payment.service;

public final class ExpiryDecision {

    public enum Kind { VALID, EXPIRED, REVIEW }

    private final Kind kind;
    private final String reason;

    private ExpiryDecision(Kind kind, String reason) {
        this.kind = kind;
        this.reason = reason;
    }

    public static ExpiryDecision valid() {
        return new ExpiryDecision(Kind.VALID, null);
    }

    public static ExpiryDecision expired(String reason) {
        return new ExpiryDecision(Kind.EXPIRED, reason);
    }

    public static ExpiryDecision review(String reason) {
        return new ExpiryDecision(Kind.REVIEW, reason);
    }

    public boolean isExpired()       { return kind == Kind.EXPIRED; }
    public boolean requiresReview()  { return kind == Kind.REVIEW; }
    public boolean isValid()         { return kind == Kind.VALID; }

    public String getReason() { return reason; }
}
