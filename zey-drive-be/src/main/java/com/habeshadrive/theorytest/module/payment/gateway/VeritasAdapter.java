package com.habeshadrive.theorytest.module.payment.gateway;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.config.VeritasProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Veritas (veritas.et) receipt verification for manual transfers.
 * <p>
 * One synchronous call per receipt to the provider route (POST /verify-telebirr, /verify-cbe,
 * /verify-cbebirr, /verify-mpesa, /verify-dashen, /verify-abyssinia), header {@code x-api-key}.
 * The answer is normalised into {@link NormalizedVerifyEtResult} so {@code PaymentFinalizationService}
 * applies the same amount / receiver / date / duplicate-receipt checks as before. Veritas does not
 * check the receiver, so this adapter only reports who was credited; the caller matches it against
 * our receiving accounts. Response fields follow github.com/Vixen878/verifier-api (the Veritas API).
 */
@Service
@Slf4j
public class VeritasAdapter {

    public static final String PROVIDER_CODE = "veritas";

    public static final Set<String> RAILS = Set.of("TELEBIRR", "CBE", "CBE_BIRR", "MPESA", "DASHEN", "ABYSSINIA");

    private static final Set<String> COMPLETED_STATUSES = Set.of("completed", "complete", "success", "successful", "paid");

    private static final List<DateTimeFormatter> LOCAL_FORMATS = List.of(
            DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("M/d/yyyy, h:mm:ss a", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("M/d/yyyy h:mm:ss a", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("M/d/yyyy, h:mm a", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("d MMM yyyy HH:mm:ss", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("MMM d, yyyy h:mm:ss a", Locale.ENGLISH));

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final VeritasProperties props;

    public VeritasAdapter(RestTemplateBuilder builder, ObjectMapper objectMapper, VeritasProperties props) {
        this.restTemplate = builder
                .connectTimeout(Duration.ofMillis(props.getConnectTimeoutMs()))
                .readTimeout(Duration.ofMillis(props.getReadTimeoutMs()))
                .build();
        this.objectMapper = objectMapper;
        this.props = props;
    }

    public boolean isConfigured() {
        return props.getApiKey() != null && !props.getApiKey().isBlank()
                && props.getBaseUrl() != null && !props.getBaseUrl().isBlank();
    }

    /** What the learner submitted for one receipt. */
    public record Submission(String rail, String reference, String accountSuffix, String phoneNumber) { }

    /** The older CBE transaction numbers: FT, the date as five digits, then letters and digits. */
    private static final Pattern CBE_FT_NUMBER = Pattern.compile("(?i)FT\\d{5}[A-Z0-9]+");

    /** FT numbers may be typed in any case; newer CBE receipt codes and links may be case-sensitive. */
    private static String cbeReference(String ref) {
        return CBE_FT_NUMBER.matcher(ref).matches() ? ref.toUpperCase(Locale.ROOT) : ref;
    }

    /** The route and JSON body Veritas expects for a rail. Exposed for the audit trail and tests. */
    public record Call(String path, Map<String, Object> body) { }

    public Call buildCall(Submission s) {
        String rail = normaliseRail(s.rail());
        String ref = s.reference() == null ? "" : s.reference().trim();
        Map<String, Object> body = new LinkedHashMap<>();
        return switch (rail) {
            case "TELEBIRR" -> { body.put("reference", ref.toUpperCase(Locale.ROOT)); yield new Call("/verify-telebirr", body); }
            case "CBE" -> {
                body.put("reference", cbeReference(ref));
                if (notBlank(s.accountSuffix())) body.put("accountSuffix", digits(s.accountSuffix()));
                yield new Call("/verify-cbe", body);
            }
            case "CBE_BIRR" -> {
                body.put("receiptNumber", ref.toUpperCase(Locale.ROOT));
                if (notBlank(s.phoneNumber())) body.put("phoneNumber", ReceivingAccountMatcher.normalisePhone(digits(s.phoneNumber())));
                yield new Call("/verify-cbebirr", body);
            }
            case "MPESA" -> { body.put("reference", ref.toUpperCase(Locale.ROOT)); yield new Call("/verify-mpesa", body); }
            case "DASHEN" -> { body.put("reference", ref); yield new Call("/verify-dashen", body); }
            case "ABYSSINIA" -> {
                body.put("reference", ref.toUpperCase(Locale.ROOT));
                if (notBlank(s.accountSuffix())) body.put("suffix", digits(s.accountSuffix()));
                yield new Call("/verify-abyssinia", body);
            }
            default -> throw new IllegalArgumentException("Unsupported Veritas rail: " + s.rail());
        };
    }

    public NormalizedVerifyEtResult verify(Submission submission) {
        String rail = normaliseRail(submission.rail());
        Call call = buildCall(submission);
        String url = trimSlash(props.getBaseUrl()) + call.path();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        headers.set("x-api-key", props.getApiKey());

        try {
            ResponseEntity<String> response = restTemplate.postForEntity(url, new HttpEntity<>(call.body(), headers), String.class);
            return normalise(rail, submission.reference(), response.getStatusCode().value(), response.getBody());
        } catch (HttpStatusCodeException e) {
            log.warn("Veritas HTTP {} on {} for reference {}", e.getStatusCode().value(), call.path(), mask(submission.reference()));
            return normalise(rail, submission.reference(), e.getStatusCode().value(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.error("Veritas call failed on {}: {}", call.path(), e.getMessage());
            return failed(rail, 0, "verifier_unavailable", Map.of("error", String.valueOf(e.getMessage())));
        }
    }

    /** Turns a Veritas HTTP answer into the normalised result. Pure, so it is unit-tested. */
    public NormalizedVerifyEtResult normalise(String rail, String submittedReference, int httpStatus, String rawBody) {
        rail = normaliseRail(rail);
        JsonNode body = parse(rawBody);
        Map<String, Object> raw = toMap(body, rawBody);

        if (httpStatus < 200 || httpStatus >= 300) {
            return failed(rail, httpStatus, errorCodeFor(httpStatus), raw);
        }
        if (body == null || !body.isObject()) {
            return failed(rail, httpStatus, "verifier_bad_response", raw);
        }

        JsonNode data = body.has("data") && body.get("data").isObject() ? body.get("data") : body;
        boolean success = body.has("success")
                ? body.get("success").asBoolean(false)
                // CBE Birr returns the receipt itself, with no success flag
                : (text(data, "receiptNumber", "receiptNo", "transactionId", "reference") != null);
        if (!success) {
            return failed(rail, httpStatus, "receipt_not_verified", raw);
        }

        String status = text(data, "transactionStatus", "status");
        if (status != null && !COMPLETED_STATUSES.contains(status.trim().toLowerCase(Locale.ROOT))) {
            return failed(rail, httpStatus, "transaction_not_completed", raw);
        }

        BigDecimal amount;
        String receiverName;
        String receiverAccount;
        String txId;
        String dateText;
        switch (rail) {
            case "TELEBIRR" -> {
                amount = amount(data, "settledAmount", "amount");
                receiverName = text(data, "creditedPartyName", "receiverName");
                receiverAccount = text(data, "creditedPartyAccountNo", "receiverAccount");
                txId = text(data, "receiptNo", "transactionId", "reference");
                dateText = text(data, "paymentDate", "date");
            }
            case "CBE_BIRR" -> {
                amount = amount(data, "paidAmount", "amount");
                receiverName = text(data, "receiverName");
                receiverAccount = text(data, "creditAccount", "receiverAccount");
                txId = text(data, "receiptNumber", "reference", "orderId");
                dateText = text(data, "transactionDate", "date");
            }
            case "MPESA" -> {
                amount = amount(data, "amount");
                receiverName = text(data, "receiverName");
                receiverAccount = text(data, "receiverAccount");
                txId = text(data, "transactionId", "receiptNo");
                dateText = text(data, "paymentDate", "date");
            }
            case "DASHEN" -> {
                amount = amount(data, "transactionAmount", "amount");
                receiverName = text(data, "receiverName");
                receiverAccount = null; // Dashen receipts carry no credited account
                txId = text(data, "transactionReference", "reference");
                dateText = text(data, "transactionDate", "date");
            }
            default -> { // CBE, ABYSSINIA
                amount = amount(data, "amount", "transactionAmount");
                receiverName = text(data, "receiver", "receiverName");
                receiverAccount = text(data, "receiverAccount", "creditAccount");
                txId = text(data, "reference", "transactionReference");
                dateText = text(data, "date", "transactionDate", "paymentDate");
            }
        }

        return NormalizedVerifyEtResult.builder()
                .processingStatus("completed")
                .status("success")
                .verified(true)
                .bank(rail)
                .amount(amount)
                .settledAmount(amount)
                .currency("ETB")
                .transactionNumber(txId)
                .referenceNumber(submittedReference)
                .transactionTimestamp(dateText)
                .providerTransactionAt(parseDate(dateText))
                .receiverName(receiverName)
                .receiverAccount(receiverAccount)
                .rawPayload(raw)
                .httpStatus(httpStatus)
                .build();
    }

    static String errorCodeFor(int httpStatus) {
        return switch (httpStatus) {
            case 400 -> "invalid_reference";
            case 401, 403 -> "verifier_auth_error";
            case 402 -> "verifier_credits_exhausted";
            case 404 -> "receipt_not_found";
            case 409 -> "receipt_conflict";
            case 422 -> "receipt_not_verified";
            case 429 -> "verifier_rate_limited";
            default -> "verifier_unavailable";
        };
    }

    /** Codes that mean "our side or Veritas is down", not "the learner's receipt is wrong". */
    public static boolean isVerifierProblem(String errorCode) {
        return errorCode != null && errorCode.startsWith("verifier_");
    }

    Instant parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        String v = value.trim();
        try {
            return Instant.parse(v);
        } catch (DateTimeParseException ignored) { }
        try {
            return OffsetDateTime.parse(v).toInstant();
        } catch (DateTimeParseException ignored) { }
        ZoneId zone = ZoneId.of(props.getTimeZone());
        for (DateTimeFormatter f : LOCAL_FORMATS) {
            try {
                return LocalDateTime.parse(v, f).atZone(zone).toInstant();
            } catch (DateTimeParseException ignored) { }
        }
        log.warn("Veritas: unrecognised receipt date '{}'", v);
        return null;
    }

    private NormalizedVerifyEtResult failed(String rail, int httpStatus, String errorCode, Map<String, Object> raw) {
        return NormalizedVerifyEtResult.builder()
                .processingStatus("failed")
                .status("failed")
                .verified(false)
                .bank(rail)
                .httpStatus(httpStatus)
                .errorCode(errorCode)
                .rawPayload(raw)
                .build();
    }

    private static String normaliseRail(String rail) {
        return rail == null ? "" : rail.trim().toUpperCase(Locale.ROOT).replace('-', '_');
    }

    private static String text(JsonNode node, String... names) {
        if (node == null) return null;
        for (String n : names) {
            JsonNode v = node.get(n);
            if (v != null && !v.isNull() && !v.isContainerNode()) {
                String s = v.asText().trim();
                if (!s.isEmpty()) return s;
            }
        }
        return null;
    }

    /** Numbers or strings such as "1,234.00 Birr" / "ETB 1,234.00". */
    static BigDecimal amount(JsonNode node, String... names) {
        if (node == null) return null;
        for (String n : names) {
            JsonNode v = node.get(n);
            if (v == null || v.isNull()) continue;
            if (v.isNumber()) return v.decimalValue();
            String s = v.asText().replaceAll("[^0-9.]", "");
            if (s.isEmpty()) continue;
            try {
                return new BigDecimal(s);
            } catch (NumberFormatException ignored) { }
        }
        return null;
    }

    private JsonNode parse(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return objectMapper.readTree(raw);
        } catch (Exception e) {
            return null;
        }
    }

    private Map<String, Object> toMap(JsonNode body, String raw) {
        if (body != null && body.isObject()) {
            try {
                return objectMapper.convertValue(body, new TypeReference<Map<String, Object>>() { });
            } catch (IllegalArgumentException ignored) { }
        }
        Map<String, Object> m = new HashMap<>();
        if (raw != null) m.put("raw", raw.length() > 2000 ? raw.substring(0, 2000) : raw);
        return m;
    }

    private static String digits(String s) {
        return s == null ? null : s.replaceAll("[^0-9]", "");
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String trimSlash(String s) {
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }

    private static String mask(String ref) {
        if (ref == null || ref.length() <= 4) return "****";
        return "****" + ref.substring(ref.length() - 4);
    }
}
