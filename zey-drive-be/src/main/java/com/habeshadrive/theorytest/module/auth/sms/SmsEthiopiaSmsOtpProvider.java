package com.habeshadrive.theorytest.module.auth.sms;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SMS Ethiopia (smsethiopia.com). Per its API reference:
 * POST https://smsethiopia.com/api/sms/send, header {@code KEY: <api key>} (not Authorization),
 * JSON body {@code {"msisdn":"2519XXXXXXXX","text":"..."}}.
 * Success: HTTP 200 {@code {"sent":true,"id":0,"description":"Accepted for delivery"}}
 * (older answers: {@code {"status":"success","message":"..."}}).
 * Errors: {@code {"error_message":"... Error Code :: 10005"}}; 10000 invalid msisdn, 10002 campaign not
 * active, 10005 no SMS balance, 10006 sender ID not approved, 10007 number not whitelisted (test campaign).
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.sms.provider", havingValue = "SMS_ETHIOPIA")
public class SmsEthiopiaSmsOtpProvider implements SmsOtpProvider {

    private static final Pattern ERROR_CODE = Pattern.compile("Error Code\\s*::\\s*(\\d+)");

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${app.sms.sms-ethiopia.base-url:https://smsethiopia.com/api/sms/send}")
    private String baseUrl;

    @Value("${app.sms.sms-ethiopia.api-key:}")
    private String apiKey;

    @Value("${app.sms.otp-message-template:Your Zey Drive code is {otp}. It expires in 10 minutes. Do not share it.}")
    private String messageTemplate;

    @Override
    public void sendOtp(String canonicalPhoneNumber, String otp) {
        if (apiKey == null || apiKey.isBlank()) {
            log.error("SMS Ethiopia API key not configured (SMS_ETHIOPIA_API_KEY) - OTP not sent");
            throw new SmsDeliveryException("SMS provider not configured", "not_configured");
        }

        Map<String, Object> body = new HashMap<>();
        body.put("msisdn", canonicalPhoneNumber);
        body.put("text", messageTemplate.replace("{otp}", otp));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("KEY", apiKey);

        try {
            ResponseEntity<String> response = restTemplate.postForEntity(baseUrl, new HttpEntity<>(body, headers), String.class);
            JsonNode json = parse(response.getBody());
            if (response.getStatusCode().is2xxSuccessful() && isAccepted(json)) {
                log.info("OTP SMS accepted by SMS Ethiopia for {}", mask(canonicalPhoneNumber));
                return;
            }
            throw failure(json, response.getStatusCode().value());
        } catch (HttpStatusCodeException e) {
            throw failure(parse(e.getResponseBodyAsString()), e.getStatusCode().value());
        } catch (SmsDeliveryException e) {
            throw e;
        } catch (Exception e) {
            log.error("SMS Ethiopia request failed for {}: {}", mask(canonicalPhoneNumber), e.getMessage());
            throw new SmsDeliveryException("SMS delivery error", e);
        }
    }

    static boolean isAccepted(JsonNode json) {
        if (json == null || json.has("error_message")) return false;
        if (json.path("sent").asBoolean(false)) return true;
        return "success".equalsIgnoreCase(json.path("status").asText(""));
    }

    private SmsDeliveryException failure(JsonNode json, int httpStatus) {
        String message = json == null ? "HTTP " + httpStatus
                : json.has("error_message") ? json.get("error_message").asText()
                : json.has("message") ? json.get("message").asText()
                : json.toString();
        String code = null;
        Matcher m = ERROR_CODE.matcher(message);
        if (m.find()) code = m.group(1);
        log.error("SMS Ethiopia rejected the OTP SMS (HTTP {}, code {}): {}", httpStatus, code, message);
        return new SmsDeliveryException("SMS Ethiopia: " + message, code != null ? code : "http_" + httpStatus);
    }

    private JsonNode parse(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return objectMapper.readTree(raw);
        } catch (Exception e) {
            return null;
        }
    }

    private static String mask(String phone) {
        return phone == null || phone.length() < 4 ? "****" : "*******" + phone.substring(phone.length() - 4);
    }
}
