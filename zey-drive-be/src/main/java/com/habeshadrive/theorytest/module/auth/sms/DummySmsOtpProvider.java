package com.habeshadrive.theorytest.module.auth.sms;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@ConditionalOnProperty(name = "app.sms.provider", havingValue = "dummy", matchIfMissing = true)
public class DummySmsOtpProvider implements SmsOtpProvider {

    @Value("${app.sms.expose-otp-in-dev:false}")
    private boolean exposeOtpInDev;

    @Override
    public void sendOtp(String canonicalPhoneNumber, String otp) {
        log.info("SMS OTP delivery: phone={}, length={}, timestamp={}",
                canonicalPhoneNumber, otp.length(), System.currentTimeMillis());

        if (exposeOtpInDev) {
            log.info("DEV MODE: OTP for {} is [{}]", canonicalPhoneNumber, otp);
        }
    }
}
