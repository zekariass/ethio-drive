package com.habeshadrive.theorytest.module.auth.sms;

/** The SMS gateway did not accept the message. {@code code} is the gateway's error code when known. */
public class SmsDeliveryException extends RuntimeException {

    private final String code;

    public SmsDeliveryException(String message, String code) {
        super(message);
        this.code = code;
    }

    public SmsDeliveryException(String message, Throwable cause) {
        super(message, cause);
        this.code = null;
    }

    public String getCode() {
        return code;
    }
}
