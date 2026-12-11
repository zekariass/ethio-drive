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
@ConditionalOnProperty(name = "app.sms.provider", havingValue = "AFROMESSAGE")
public class AfromessageSmsOtpProvider implements SmsOtpProvider {

    private final RestTemplate restTemplate;

    @Value("${app.sms.afromessage.base-url:https://api.afromessage.com/api/send}")
    private String baseUrl;

    @Value("${app.sms.afromessage.token:}")
    private String apiToken;

    @Value("${app.sms.afromessage.identifier-id:}")
    private String identifierId;

    @Value("${app.sms.afromessage.sender-id:}")
    private String senderId;

    @Value("${app.sms.otp-message-template:Your Zey Drive verification code is: {otp}}")
    private String messageTemplate;

    @Override
    public void sendOtp(String canonicalPhoneNumber, String otp) {
        if (apiToken == null || apiToken.isBlank()) {
            log.error("Afromessage API token not configured — OTP not sent to {}", canonicalPhoneNumber);
            throw new RuntimeException("Afromessage SMS provider not configured");
        }

        String recipient = "+" + canonicalPhoneNumber;
        String message = messageTemplate.replace("{otp}", otp);

        Map<String, Object> body = new HashMap<>();
        body.put("to", recipient);
        body.put("message", message);
        if (identifierId != null && !identifierId.isBlank()) {
            body.put("from", identifierId);
        }
        if (senderId != null && !senderId.isBlank()) {
            body.put("sender", senderId);
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiToken);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
        String url = baseUrl;

        try {
            ResponseEntity<JsonNode> response = restTemplate.postForEntity(url, entity, JsonNode.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode responseBody = response.getBody();
                String acknowledge = responseBody.path("acknowledge").asText("");

                if ("success".equalsIgnoreCase(acknowledge)) {
                    String messageId = responseBody.path("response").path("message_id").asText("");
                    log.info("OTP sent via Afromessage to {}, messageId={}", canonicalPhoneNumber, messageId);
                } else {
                    String errors = extractErrors(responseBody);
                    log.error("Afromessage returned acknowledge=error for {}: {}", canonicalPhoneNumber, errors);
                    throw new RuntimeException("Afromessage SMS delivery failed: " + errors);
                }
            } else {
                log.error("Afromessage API returned non-success HTTP status {} for {}", response.getStatusCode(), canonicalPhoneNumber);
                throw new RuntimeException("Afromessage API returned status: " + response.getStatusCode());
            }
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to send OTP via Afromessage to {}: {}", canonicalPhoneNumber, e.getMessage(), e);
            throw new RuntimeException("Afromessage SMS delivery error", e);
        }
    }

    private String extractErrors(JsonNode responseBody) {
        JsonNode errorsNode = responseBody.path("response").path("errors");
        if (errorsNode.isArray() && errorsNode.size() > 0) {
            return errorsNode.get(0).asText("Unknown error");
        }
        return responseBody.path("response").asText("Unknown error");
    }
}
