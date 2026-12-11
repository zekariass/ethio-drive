package com.habeshadrive.theorytest.module.payment.service;

public final class FinalizationResult {

    public enum Outcome {
        SUCCEEDED, PENDING, EXPIRED, REVIEW_REQUIRED, RETRYABLE_FAILURE, ALREADY_APPLIED, FAILED
    }

    private final Outcome outcome;
    private final String reason;

    private FinalizationResult(Outcome outcome, String reason) {
        this.outcome = outcome;
        this.reason = reason;
    }

    public static FinalizationResult succeeded() {
        return new FinalizationResult(Outcome.SUCCEEDED, null);
    }

    public static FinalizationResult pending() {
        return new FinalizationResult(Outcome.PENDING, null);
    }

    public static FinalizationResult expired(String reason) {
        return new FinalizationResult(Outcome.EXPIRED, reason);
    }

    public static FinalizationResult reviewRequired(String reason) {
        return new FinalizationResult(Outcome.REVIEW_REQUIRED, reason);
    }

    public static FinalizationResult retryableFailure() {
        return new FinalizationResult(Outcome.RETRYABLE_FAILURE, null);
    }

    public static FinalizationResult retryableFailure(String reason) {
        return new FinalizationResult(Outcome.RETRYABLE_FAILURE, reason);
    }

    public static FinalizationResult failed(String reason) {
        return new FinalizationResult(Outcome.FAILED, reason);
    }

    public static FinalizationResult alreadyApplied() {
        return new FinalizationResult(Outcome.ALREADY_APPLIED, null);
    }

    public Outcome getOutcome() { return outcome; }
    public String getReason()   { return reason; }

    public boolean isSucceeded()      { return outcome == Outcome.SUCCEEDED; }
    public boolean isAlreadyApplied() { return outcome == Outcome.ALREADY_APPLIED; }
}
