package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.gateway.ReceiptReference;
import lombok.Getter;

/** The receipt details cannot be right, so nothing was created or sent to the verifier. */
@Getter
public class ReceiptDetailsException extends RuntimeException {

    private final String reason;

    public ReceiptDetailsException(String reason) {
        super(message(reason));
        this.reason = reason;
    }

    private static String message(String reason) {
        return switch (reason) {
            case ReceiptReference.IS_CBE -> "This is a CBE receipt. Choose CBE as the payment method.";
            case ReceiptReference.IS_TELEBIRR -> "This looks like a Telebirr number. Choose Telebirr as the payment method.";
            case ReceiptReference.ACCOUNT_DIGITS_REQUIRED ->
                    "An FT number also needs the last 8 digits of the account you paid from.";
            default -> "This is not a transaction number. Copy it from your receipt.";
        };
    }
}
