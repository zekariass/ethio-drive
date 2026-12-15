package com.habeshadrive.theorytest.common.exception;

/** The account was switched off by an admin (users.deactivated_at). Answered as 403 ACCOUNT_DEACTIVATED. */
public class AccountDeactivatedException extends RuntimeException {

    public AccountDeactivatedException() {
        super("This account has been deactivated. Please contact support.");
    }
}
