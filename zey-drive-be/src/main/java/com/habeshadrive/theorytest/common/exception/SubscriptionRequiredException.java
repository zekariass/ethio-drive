package com.habeshadrive.theorytest.common.exception;

import lombok.Getter;

@Getter
public class SubscriptionRequiredException extends RuntimeException {
    private final String errorCode;
    
    public SubscriptionRequiredException(String message) {
        super(message);
        this.errorCode = "SUBSCRIPTION_REQUIRED";
    }
    
    public SubscriptionRequiredException(String message, String errorCode) {
        super(message);
        this.errorCode = errorCode;
    }
}
