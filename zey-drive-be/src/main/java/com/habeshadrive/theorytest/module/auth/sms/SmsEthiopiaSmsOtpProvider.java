package com.habeshadrive.theorytest.module.auth.sms;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.sms.provider", havingValue = "SMS_ETHIOPIA")
public class SmsEthiopiaSmsOtpProvider implements SmsOtpProvider {

    private final RestTemplate restTemplate;

    @Value("${app.sms.sms-ethiopia.base-url:https://smsethiopia.et/api/sms/send}")
    private String baseUrl;

    @Value("${app.sms.sms-ethiopia.api-key:}")
    private String apiKey;

    @Value("${app.sms.otp-message-template:Your Zey Drive verification code is: {otp}}")
    private String messageTemplate;

    @Override
    public void sendOtp(String canonicalPhoneNumber, String otp) {
        if (apiKey == null || apiKey.isBlank()) {
            log.error("SMSEthiopia API key not configured — OTP not sent to {}", canonicalPhoneNumber);
            throw new RuntimeException("SMSEthiopia SMS provider not configured");
        }

        String message = messageTemplate.replace("{otp}", otp);

        Map<String, Object> body = new HashMap<>();
        body.put("msisdn", canonicalPhoneNumber);
        body.put("text", message);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("KEY", apiKey);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
        String url = baseUrl;

        try {
            ResponseEntity<JsonNode> response = restTemplate.postForEntity(url, entity, JsonNode.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode responseBody = response.getBody();
                String status = responseBody.path("status").asText("");

                if ("success".equalsIgnoreCase(status)) {
                    String apiMessage = responseBody.path("message").asText("");
                    log.info("OTP sent via SMSEthiopia to {}, message={}", canonicalPhoneNumber, apiMessage);
                } else {
                    String apiMessage = responseBody.path("message").asText("Unknown error");
                    log.error("SMSEthiopia returned non-success status for {}: status={}, message={}",
                            canonicalPhoneNumber, status, apiMessage);
                    throw new RuntimeException("SMSEthiopia SMS delivery failed: " + apiMessage);
                }
            } else {
                log.error("SMSEthiopia API returned non-success HTTP status {} for {}",
                        response.getStatusCode(), canonicalPhoneNumber);
                throw new RuntimeException("SMSEthiopia API returned status: " + response.getStatusCode());
            }
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to send OTP via SMSEthiopia to {}: {}", canonicalPhoneNumber, e.getMessage(), e);
            throw new RuntimeException("SMSEthiopia SMS delivery error", e);
        }
    }
}
