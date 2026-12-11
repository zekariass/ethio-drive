package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
@ConditionalOnProperty(name = "app.billing.verifier.provider", havingValue = "VERIFY_LEUL_ET")
public class VerifyLeulEtAdapter implements TransferVerificationAdapter {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.billing.verifier.verify-leul-et.base-url:}")
    private String baseUrl;

    @Value("${app.billing.verifier.verify-leul-et.api-key:}")
    private String apiKey;

    @Override
    public String getProviderCode() {
        return "VERIFY_LEUL_ET";
    }

    @Override
    public VerificationResult verifyTransfer(VerificationRequest request) {
        log.info("Verifying transfer via VERIFY_LEUL_ET for payment reference: {}", request.getPaymentReference());

        if (baseUrl == null || baseUrl.isEmpty()) {
            log.warn("VERIFY_LEUL_ET base URL not configured — returning pending for manual review");
            return VerificationResult.builder()
                    .status("pending")
                    .message("Verifier not configured — payment will be reviewed manually")
                    .build();
        }

        String url = baseUrl + "/api/v1/verify";

        Map<String, Object> body = new HashMap<>();
        body.put("reference", request.getReferenceNumber());
        body.put("amount_minor", request.getAmountMinor());
        body.put("currency", request.getCurrency());

        if (request.getExpectedSettlementContext() != null) {
            body.put("expected_account",
                    request.getExpectedSettlementContext().get("expected_receiver_account"));
            body.put("rail",
                    request.getExpectedSettlementContext().get("expected_rail_code"));
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-API-Key", apiKey);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);

        try {
            ResponseEntity<JsonNode> response = restTemplate.postForEntity(url, entity, JsonNode.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode responseBody = response.getBody();
                String status = responseBody.path("result").asText("");
                String txnId = responseBody.path("transaction_id").asText("");

                String mappedStatus = mapLeulStatus(status);

                log.info("VERIFY_LEUL_ET verification result: raw={}, mapped={}, txnId={}", status, mappedStatus, txnId);

                return VerificationResult.builder()
                        .status(mappedStatus)
                        .providerTransactionId(txnId)
                        .message(responseBody.path("message").asText(""))
                        .transferDate(parseTransferDate(responseBody))
                        .rawResponse(objectMapper.convertValue(responseBody, Map.class))
                        .build();
            } else {
                log.error("VERIFY_LEUL_ET verification failed: status={}", response.getStatusCode());
                return VerificationResult.builder()
                        .status("pending")
                        .message("Verifier API returned non-success status — payment will be reviewed manually")
                        .build();
            }
        } catch (Exception e) {
            log.error("Failed to verify via VERIFY_LEUL_ET: {}", e.getMessage(), e);
            return VerificationResult.builder()
                    .status("pending")
                    .message("Verifier API error — payment will be reviewed manually")
                    .build();
        }
    }

    private String mapLeulStatus(String rawStatus) {
        if (rawStatus == null) return "pending";
        return switch (rawStatus.toLowerCase()) {
            case "verified", "confirmed", "matched" -> "succeeded";
            case "not_found", "unmatched", "mismatch" -> "failed";
            default -> "pending";
        };
    }

    private Instant parseTransferDate(JsonNode responseBody) {
        String dateStr = responseBody.path("transfer_date").asText(null);
        if (dateStr == null || dateStr.isEmpty()) {
            dateStr = responseBody.path("transaction_date").asText(null);
        }
        if (dateStr == null || dateStr.isEmpty()) {
            return null;
        }
        try {
            return Instant.parse(dateStr);
        } catch (DateTimeParseException e) {
            log.warn("Could not parse transfer date: {}", dateStr);
            return null;
        }
    }
}
