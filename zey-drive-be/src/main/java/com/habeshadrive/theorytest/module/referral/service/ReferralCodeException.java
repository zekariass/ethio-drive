package com.habeshadrive.theorytest.module.referral.service;

/** A referral code that cannot be used now; answered 400 REFERRAL_CODE_INVALID with the reason in details. */
public class ReferralCodeException extends RuntimeException {
    private final String reason;

    public ReferralCodeException(String reason) {
        super("This referral code cannot be used (" + reason + ")");
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
