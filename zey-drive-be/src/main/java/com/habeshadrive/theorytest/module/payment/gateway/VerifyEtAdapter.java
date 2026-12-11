package com.habeshadrive.theorytest.module.payment.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class VerifyEtAdapter {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final VerifyEtProperties props;

    public static final String PROVIDER_CODE = "verify_et";

    public NormalizedVerifyEtResult submitVerification(
            Map<String, Object> bankPayload,
            String webhookUrl,
            String idempotencyKey) {

        if (!isConfigured()) {
            log.warn("Verify.et not configured — base-url or api-key missing");
            return buildUnconfiguredResult();
        }

        Map<String, Object> body = new HashMap<>(bankPayload);
        if (webhookUrl != null) {
            body.put("webhookUrl", webhookUrl);
        }

        String url = props.getBaseUrl() + "/api/verify?waitMs=" + props.getWaitMs();

        try {
            ResponseEntity<JsonNode> response = postToVerifyEt(url, body, idempotencyKey, webhookUrl);
            return normalizeResponse(response);
        } catch (HttpClientErrorException e) {
            log.warn("Verify.et HTTP {} for idempotency key {}: {}",
                    e.getStatusCode(), idempotencyKey, e.getResponseBodyAsString());
            return NormalizedVerifyEtResult.builder()
                    .httpStatus(e.getStatusCode().value())
                    .processingStatus("failed")
                    .errorCode("http_" + e.getStatusCode().value())
                    .build();
        } catch (Exception e) {
            log.error("Verify.et request failed for {}: {}", idempotencyKey, e.getMessage(), e);
            return NormalizedVerifyEtResult.builder()
                    .httpStatus(0)
                    .processingStatus("unknown")
                    .errorCode("network_error")
                    .build();
        }
    }

    public NormalizedVerifyEtResult fetchResult(UUID requestId) {
        if (!isConfigured()) {
            return buildUnconfiguredResult();
        }
        String url = props.getBaseUrl() + "/api/verify/" + requestId;
        try {
            HttpHeaders headers = buildHeaders(null);
            ResponseEntity<JsonNode> response =
                    restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
            log.info("Verify.et fetchResult HTTP {} for requestId {} — body: {}",
                    response.getStatusCode().value(), requestId, response.getBody());
            return normalizeResponse(response);
        } catch (HttpClientErrorException e) {
            log.warn("Verify.et fetchResult HTTP {} for requestId {}", e.getStatusCode(), requestId);
            return NormalizedVerifyEtResult.builder()
                    .requestId(requestId.toString())
                    .httpStatus(e.getStatusCode().value())
                    .processingStatus("unknown")
                    .errorCode("http_" + e.getStatusCode().value())
                    .build();
        } catch (Exception e) {
            log.error("Verify.et fetchResult failed for {}: {}", requestId, e.getMessage(), e);
            return NormalizedVerifyEtResult.builder()
                    .requestId(requestId.toString())
                    .httpStatus(0)
                    .processingStatus("unknown")
                    .errorCode("network_error")
                    .build();
        }
    }

    public Map<String, Object> buildBankPayload(String bankCode, String reference,
                                                 String accountSuffix, String phoneNumber) {
        Map<String, Object> payload = new HashMap<>();
        String bank = bankCode.toLowerCase().replace("_", "");
        payload.put("bank", bank);

        switch (bank) {
            case "cbe" -> {
                payload.put("referenceNumber", reference);
                if (accountSuffix != null) payload.put("accountSuffix", accountSuffix);
            }
            case "telebirr" -> payload.put("reference", reference);
            case "cbebirr" -> {
                payload.put("receiptNumber", reference);
                if (phoneNumber != null) payload.put("phoneNumber", canonicalEthiopianPhone(phoneNumber));
            }
            case "mpesa" -> payload.put("reference", reference);
            case "boa" -> {
                payload.put("referenceNumber", reference);
                if (accountSuffix != null) payload.put("accountSuffix", accountSuffix);
            }
            default -> payload.put("referenceNumber", reference);
        }
        return payload;
    }

    private NormalizedVerifyEtResult normalizeResponse(ResponseEntity<JsonNode> response) {
        int httpStatus = response.getStatusCode().value();
        JsonNode root = response.getBody();
        if (root == null) {
            return NormalizedVerifyEtResult.builder()
                    .httpStatus(httpStatus)
                    .processingStatus("unknown")
                    .build();
        }

        boolean is202 = (httpStatus == 202);

        // Unwrap the {"success":true,"message":"...","data":{"requestId":...}} envelope
        // used by fetchResult (GET). The initial POST response is flat (requestId at root).
        JsonNode dataNode = root.path("data");
        JsonNode main = (dataNode.isObject() && dataNode.has("requestId")) ? dataNode : root;

        String requestId = main.path("requestId").asText(null);
        JsonNode verification = main.path("verification");

        // Resolve firstResult: prefer data[] array (submit format), then "result" object (fetchResult format)
        JsonNode innerData = main.path("data");
        JsonNode firstResult;
        if (innerData.isArray() && !innerData.isEmpty()) {
            firstResult = innerData.get(0);
        } else if (main.has("result") && main.path("result").isObject()) {
            firstResult = main.path("result");
        } else {
            firstResult = null;
        }

        // Status: verification node → main node → firstResult
        String status = verification.path("status").asText(null);
        if (status == null) status = main.path("status").asText(null);
        if (status == null && firstResult != null) status = firstResult.path("status").asText(null);

        // Verified: same cascade
        boolean verified = verification.path("verified").asBoolean(false);
        if (!verified) verified = main.path("verified").asBoolean(false);
        if (!verified && firstResult != null) verified = firstResult.path("verified").asBoolean(false);

        String processingStatus = resolveProcessingStatus(main, verification, firstResult, is202);

        NormalizedVerifyEtResult.NormalizedVerifyEtResultBuilder builder =
                NormalizedVerifyEtResult.builder()
                        .requestId(requestId)
                        .httpStatus(httpStatus)
                        .processingStatus(processingStatus)
                        .status(status)
                        .verified(verified)
                        .rawPayload(objectMapper.convertValue(root, Map.class));

        if (firstResult != null && !firstResult.isMissingNode()) {
            builder.bank(firstResult.path("bank").asText(null));
            builder.transactionNumber(nullIfBlank(firstResult.path("transactionNumber").asText(null)));
            builder.receiptNumber(nullIfBlank(firstResult.path("receiptNumber").asText(null)));
            builder.referenceNumber(nullIfBlank(firstResult.path("referenceNumber").asText(
                    firstResult.path("reference").asText(null))));
            builder.currency(extractCurrency(firstResult));
            builder.amount(extractAmount(firstResult, "amount"));
            builder.settledAmount(extractSettledAmount(firstResult));
            builder.providerTransactionAt(parseTimestamp(firstResult));
            builder.settlementAccountMatch(extractSettlementMatch(firstResult));
            builder.confirmationHistory(extractConfirmationHistory(firstResult));
        } else if (!is202) {
            builder.bank(main.path("bank").asText(verification.path("bank").asText(null)));
        }

        return builder.build();
    }

    private String resolveProcessingStatus(JsonNode main, JsonNode verification, JsonNode firstResult, boolean is202) {
        if (is202) return "queued";

        String procStatus = verification.path("processingStatus").asText(null);
        if (procStatus == null || procStatus.isBlank()) {
            procStatus = main.path("processingStatus").asText(null);
        }
        if ((procStatus == null || procStatus.isBlank()) && firstResult != null) {
            procStatus = firstResult.path("processingStatus").asText(null);
        }
        if (procStatus == null || procStatus.isBlank()) {
            procStatus = main.path("status").asText(null);
        }
        if ((procStatus == null || procStatus.isBlank()) && !verification.isMissingNode()) {
            procStatus = verification.path("status").asText(null);
        }
        if (procStatus != null && !procStatus.isBlank()) {
            String lower = procStatus.toLowerCase();
            if (lower.equals("completed") || lower.equals("success") || lower.equals("succeeded")) {
                return "completed";
            }
            if (lower.equals("queued") || lower.equals("pending")) {
                return "queued";
            }
            if (lower.equals("running") || lower.equals("processing")) {
                return "running";
            }
            if (lower.equals("failed") || lower.equals("error")) {
                return "failed";
            }
            return lower;
        }

        return "completed";
    }

    private SettlementAccountMatch extractSettlementMatch(JsonNode node) {
        JsonNode sam = node.path("settlementAccountMatch");
        if (sam.isMissingNode() || sam.isNull()) return null;
        return SettlementAccountMatch.builder()
                .matched(booleanOrNull(sam, "matched"))
                .ambiguous(booleanOrNull(sam, "ambiguous"))
                .matchConfidence(sam.path("matchConfidence").asText(null))
                .matchType(sam.path("matchType").asText(null))
                .candidateCount(sam.path("candidateCount").isInt()
                        ? sam.path("candidateCount").asInt() : null)
                .reason(sam.path("reason").asText(null))
                .build();
    }

    private ConfirmationHistory extractConfirmationHistory(JsonNode node) {
        JsonNode ch = node.path("confirmationHistory");
        if (ch.isMissingNode() || ch.isNull()) return null;
        return ConfirmationHistory.builder()
                .confirmedBefore(booleanOrNull(ch, "confirmedBefore"))
                .isFirstConfirmation(booleanOrNull(ch, "isFirstConfirmation"))
                .confirmationCount(ch.path("confirmationCount").isInt()
                        ? ch.path("confirmationCount").asInt() : null)
                .build();
    }

    private String extractCurrency(JsonNode node) {
        String cur = node.path("currency").asText(null);
        if (cur != null && !cur.isBlank()) return cur;
        cur = node.path("details").path("currency").asText(null);
        return (cur != null && !cur.isBlank()) ? cur : null;
    }

    private BigDecimal extractAmount(JsonNode node, String field) {
        JsonNode n = node.path(field);
        if (n.isNumber()) return n.decimalValue();
        JsonNode details = node.path("details");
        n = details.path(field);
        if (n.isNumber()) return n.decimalValue();
        return null;
    }

    private BigDecimal extractSettledAmount(JsonNode node) {
        // Direct settledAmountValue field
        BigDecimal v = extractAmount(node, "settledAmountValue");
        if (v != null) return v;
        // Telebirr and others nest it inside bankSpecific
        JsonNode bankSpecific = node.path("bankSpecific");
        if (!bankSpecific.isMissingNode()) {
            v = extractAmount(bankSpecific, "settledAmountValue");
            if (v != null) return v;
        }
        return null;
    }

    private Instant parseTimestamp(JsonNode node) {
        for (String field : new String[]{"timestamp", "paymentDateIsoUtc", "transactionDateIsoUtc"}) {
            String raw = node.path(field).asText(null);
            if (raw == null || raw.isBlank()) {
                raw = node.path("details").path(field).asText(null);
            }
            if (raw != null && !raw.isBlank()) {
                try {
                    return Instant.parse(raw);
                } catch (DateTimeParseException ex) {
                    log.debug("Could not parse timestamp field '{}': {}", field, raw);
                }
            }
        }
        return null;
    }

    private ResponseEntity<JsonNode> postToVerifyEt(String url, Map<String, Object> body,
                                                     String idempotencyKey, String webhookUrl) {
        HttpHeaders headers = buildHeaders(idempotencyKey);
        if (webhookUrl != null) {
            headers.set("x-webhook-url", webhookUrl);
        }
        return restTemplate.postForEntity(url, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private HttpHeaders buildHeaders(String idempotencyKey) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-api-key", props.getApiKey());
        if (idempotencyKey != null) {
            headers.set("Idempotency-Key", idempotencyKey);
        }
        return headers;
    }

    public boolean isConfigured() {
        return props.getBaseUrl() != null && !props.getBaseUrl().isBlank()
            && props.getApiKey() != null && !props.getApiKey().isBlank();
    }

    private NormalizedVerifyEtResult buildUnconfiguredResult() {
        return NormalizedVerifyEtResult.builder()
                .httpStatus(0)
                .processingStatus("failed")
                .errorCode("not_configured")
                .build();
    }

    public static String canonicalEthiopianPhone(String raw) {
        if (raw == null) return null;
        String cleaned = raw.trim().replace(" ", "").replace("-", "");
        if (cleaned.startsWith("+251")) cleaned = cleaned.substring(1);
        if (cleaned.startsWith("0"))   cleaned = "251" + cleaned.substring(1);
        return cleaned;
    }

    private Boolean booleanOrNull(JsonNode node, String field) {
        JsonNode n = node.path(field);
        return n.isBoolean() ? n.booleanValue() : null;
    }

    private String nullIfBlank(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }
}
