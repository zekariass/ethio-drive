package com.habeshadrive.theorytest.module.auth.sms;

public interface SmsOtpProvider {

    void sendOtp(String canonicalPhoneNumber, String otp);
}
