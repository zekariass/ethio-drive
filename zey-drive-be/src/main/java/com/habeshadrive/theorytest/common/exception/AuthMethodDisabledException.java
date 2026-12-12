package com.habeshadrive.theorytest.common.exception;

/** A sign-in method that is switched off (app.auth.methods.*). Answered as 403 AUTH_METHOD_DISABLED. */
public class AuthMethodDisabledException extends RuntimeException {

    private final String method;

    public AuthMethodDisabledException(String method, String message) {
        super(message);
        this.method = method;
    }

    public String getMethod() {
        return method;
    }
}
