package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class ChapaGatewayAdapter implements OnlinePaymentGatewayAdapter {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.billing.chapa.base-url:https://api.chapa.co/v1}")
    private String baseUrl;

    @Value("${app.billing.chapa.secret-key:}")
    private String secretKey;

    @Value("${app.billing.chapa.webhook-secret:}")
    private String webhookSecret;

    @Value("${app.billing.chapa.title:Zey Drive}")
    private String defaultTitle;

    @Override
    public String getProviderCode() {
        return "CHAPA";
    }

    @Override
    public boolean isConfigured() {
        return secretKey != null && !secretKey.isBlank() && !secretKey.contains("${");
    }

    @Override
    public GatewayInitResponse initializeCheckout(GatewayInitRequest request) {
        log.info("Initializing Chapa checkout for payment reference: {}", request.getPaymentReference());

        String url = baseUrl + "/transaction/initialize";

        Map<String, Object> body = new HashMap<>();
        body.put("amount", formatAmount(request.getAmountMinor()));
        body.put("currency", request.getCurrency());
        body.put("tx_ref", request.getPaymentReference());
        body.put("callback_url", request.getCallbackUrl() != null ? request.getCallbackUrl() : request.getSuccessUrl());
        body.put("return_url", request.getSuccessUrl());
        body.put("title", defaultTitle);
        body.put("description", request.getPackageName());

        Map<String, String> customization = new HashMap<>();
        customization.put("title", defaultTitle);
        customization.put("description", request.getPackageName());
        body.put("customization", customization);

        Map<String, Object> customer = new HashMap<>();
        customer.put("email", request.getUserEmail());
        if (request.getUserFullName() != null) {
            customer.put("first_name", request.getUserFullName());
        }
        body.put("customer", customer);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(secretKey);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);

        try {
            ResponseEntity<JsonNode> response = restTemplate.postForEntity(url, entity, JsonNode.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode responseBody = response.getBody();
                String status = responseBody.path("status").asText("");
                String checkoutUrl = responseBody.path("data").path("checkout_url").asText("");
                String txRef = responseBody.path("data").path("tx_ref").asText(request.getPaymentReference());

                log.info("Chapa checkout initialized: status={}, checkoutUrl={}", status, checkoutUrl);

                return GatewayInitResponse.builder()
                        .checkoutUrl(checkoutUrl)
                        .gatewayReference(txRef)
                        .status(status)
                        .message(responseBody.path("message").asText(""))
                        .rawResponse(objectMapper.convertValue(responseBody, Map.class))
                        .build();
            } else {
                log.error("Chapa checkout initialization failed: status={}", response.getStatusCode());
                return GatewayInitResponse.builder()
                        .status("failed")
                        .message("Chapa API returned non-success status: " + response.getStatusCode())
                        .build();
            }
        } catch (Exception e) {
            log.error("Failed to initialize Chapa checkout: {}", e.getMessage(), e);
            return GatewayInitResponse.builder()
                    .status("failed")
                    .message("Chapa API error: " + e.getMessage())
                    .build();
        }
    }

    @Override
    public boolean verifySignature(String payload, String signature) {
        // Chapa webhook verification: compare the secret key sent in the header
        if (webhookSecret == null || webhookSecret.isEmpty()) {
            log.warn("Chapa webhook secret not configured — rejecting webhook");
            return false;
        }
        if (signature == null || signature.isEmpty()) {
            log.warn("Chapa webhook missing signature header");
            return false;
        }
        return java.security.MessageDigest.isEqual(
                webhookSecret.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                signature.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    @Override
    public GatewayPaymentStatus verifyPaymentStatus(String gatewayReference) {
        log.info("Verifying Chapa payment status for reference: {}", gatewayReference);

        String url = baseUrl + "/transaction/verify/" + gatewayReference;

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(secretKey);

        HttpEntity<Void> entity = new HttpEntity<>(headers);

        try {
            ResponseEntity<JsonNode> response = restTemplate.exchange(url, HttpMethod.GET, entity, JsonNode.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode responseBody = response.getBody();
                String status = responseBody.path("data").path("status").asText("");
                String txId = responseBody.path("data").path("id").asText("");

                String mappedStatus = mapChapaStatus(status);

                log.info("Chapa payment status verified: raw={}, mapped={}, txId={}", status, mappedStatus, txId);

                return GatewayPaymentStatus.builder()
                        .status(mappedStatus)
                        .providerTransactionId(txId)
                        .rawResponse(objectMapper.convertValue(responseBody, Map.class))
                        .build();
            } else {
                log.error("Chapa payment verification failed: status={}", response.getStatusCode());
                return GatewayPaymentStatus.builder()
                        .status("failed")
                        .build();
            }
        } catch (Exception e) {
            log.error("Failed to verify Chapa payment status: {}", e.getMessage(), e);
            return GatewayPaymentStatus.builder()
                    .status("failed")
                    .build();
        }
    }

    private String formatAmount(Long amountMinor) {
        // Chapa expects amount in major units (e.g., 10.00)
        return String.format("%.2f", amountMinor / 100.0);
    }

    private String mapChapaStatus(String chapaStatus) {
        if (chapaStatus == null) return "failed";
        return switch (chapaStatus.toLowerCase()) {
            case "success", "successful", "paid" -> "succeeded";
            case "failed", "cancelled", "canceled" -> "failed";
            default -> "pending";
        };
    }
}
