package com.habeshadrive.theorytest.module.payment.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.config.ArifPayProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * ArifPay hosted checkout + Telebirr USSD push (IMPLEMENTATION_PLAN §4.2, CONTRACT §8).
 * <p>
 * Everything below comes from ArifPay's public Postman collections and is <b>not yet confirmed</b>
 * with ArifPay. Field names live in {@link F}, paths and the expiry format in {@link ArifPayProperties},
 * so adjusting them is a one-line change. Response parsing is deliberately defensive.
 * <p>
 * No webhook signature is documented, so {@link #verifySignature} always returns false: the notify
 * callback is only a trigger, and every decision comes from {@link #verifyPaymentStatus}.
 */
@Component
@Slf4j
public class ArifPayGatewayAdapter implements OnlinePaymentGatewayAdapter {

    public static final String PROVIDER_CODE = "ARIFPAY";
    public static final String HEADER_API_KEY = "x-arifpay-key";
    public static final String HEADER_SIM_MODE = "x-arifpay-sim-mode";

    /** Request/response field names in one place. */
    static final class F {
        static final String CANCEL_URL = "cancelUrl";
        static final String ERROR_URL = "errorUrl";
        static final String NOTIFY_URL = "notifyUrl";
        static final String SUCCESS_URL = "successUrl";
        static final String PHONE = "phone";
        static final String EMAIL = "email";
        static final String NONCE = "nonce";
        static final String EXPIRE_DATE = "expireDate";
        static final String ITEMS = "items";
        static final String ITEM_NAME = "name";
        static final String ITEM_QUANTITY = "quantity";
        static final String ITEM_PRICE = "price";
        static final String ITEM_DESCRIPTION = "description";
        static final String LANG = "lang";
        static final String AMOUNT = "amount";                 // sandbox only
        static final String PAYMENT_METHODS = "paymentMethods"; // optional
        static final String BENEFICIARIES = "beneficiaries";    // optional
        static final String TRANSFER_SESSION_ID = "sessionId";
        static final String TRANSFER_PHONE = "phoneNumber";

        static final String[] SESSION_ID = {"data.sessionId", "data.SessionId", "data.sessionID", "data.uuid",
                "sessionId", "SessionId", "uuid", "data.id"};
        static final String[] PAYMENT_URL = {"data.paymentUrl", "data.PaymentUrl", "data.approvalUrl",
                "data.checkoutUrl", "paymentUrl", "approvalUrl"};
        static final String[] STATUS = {"data.transaction.transactionStatus", "data.transactionStatus",
                "data.paymentStatus", "data.transaction.status", "data.status", "data.sessionStatus",
                "transactionStatus", "paymentStatus"};
        static final String[] TRANSACTION_ID = {"data.transaction.transactionId", "data.transactionId",
                "data.transaction.id", "transactionId"};
        static final String[] AMOUNT_PATHS = {"data.totalAmount", "data.amount", "data.transaction.amount",
                "totalAmount"};
        static final String[] NONCE_PATHS = {"data.nonce", "nonce"};

        private F() { }
    }

    static final DateTimeFormatter EXPIRE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT);

    private final RestTemplate restTemplate;
    private final ArifPayProperties props;
    private final ObjectMapper objectMapper;

    @Autowired
    public ArifPayGatewayAdapter(RestTemplateBuilder builder, ArifPayProperties props, ObjectMapper objectMapper) {
        this(builder.connectTimeout(Duration.ofMillis(props.getConnectTimeoutMs()))
                .readTimeout(Duration.ofMillis(props.getReadTimeoutMs()))
                .build(), props, objectMapper);
    }

    /** For tests: bind a MockRestServiceServer to {@code restTemplate}. */
    public ArifPayGatewayAdapter(RestTemplate restTemplate, ArifPayProperties props, ObjectMapper objectMapper) {
        this.restTemplate = restTemplate;
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @Override
    public String getProviderCode() {
        return PROVIDER_CODE;
    }

    @Override
    public boolean isConfigured() {
        return props.isConfigured();
    }

    // ------------------------------------------------------------------ create

    /** Hosted checkout: POST create-session; returns sessionId (gatewayReference) and paymentUrl (checkoutUrl). */
    @Override
    public GatewayInitResponse initializeCheckout(GatewayInitRequest request) {
        String path = props.isSandbox() ? props.getSandboxCreateSessionPath() : props.getCreateSessionPath();
        return createSession(path, buildSessionBody(request, false), request.getPaymentReference());
    }

    /**
     * Telebirr USSD push. {@code direct}: one call with the session body plus phone.
     * {@code two-step}: create a session, then POST {sessionId, phoneNumber} to the transfer endpoint.
     * Either way the result carries the sessionId used for status checks; checkoutUrl may be null.
     */
    public GatewayInitResponse initializeTelebirrUssd(GatewayInitRequest request) {
        if (request.getPhone() == null || request.getPhone().isBlank()) {
            return failed("phone is required for Telebirr USSD");
        }
        if ("two-step".equalsIgnoreCase(props.getTelebirrMode())) {
            GatewayInitResponse session = initializeCheckout(request);
            if ("failed".equals(session.getStatus())) return session;
            Map<String, Object> body = new LinkedHashMap<>();
            body.put(F.TRANSFER_SESSION_ID, session.getGatewayReference());
            body.put(F.TRANSFER_PHONE, request.getPhone());
            GatewayInitResponse push = post(props.getTelebirrTransferPath(), body, request.getPaymentReference());
            if ("failed".equals(push.getStatus())) return push;
            session.setRawResponse(Map.of("session", nullSafe(session.getRawResponse()),
                    "transfer", nullSafe(push.getRawResponse())));
            session.setCheckoutUrl(null);
            return session;
        }
        return createSession(props.getTelebirrDirectPath(), buildSessionBody(request, true), request.getPaymentReference());
    }

    /** Builds the create-session body (visible for tests). */
    Map<String, Object> buildSessionBody(GatewayInitRequest request, boolean requirePhone) {
        BigDecimal price = toMajor(request.getAmountMinor());
        Map<String, Object> body = new LinkedHashMap<>();
        putIfSet(body, F.CANCEL_URL, request.getCancelUrl());
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            body.put(F.PHONE, request.getPhone());
        } else if (requirePhone) {
            throw new IllegalArgumentException("phone is required");
        }
        putIfSet(body, F.EMAIL, request.getUserEmail());
        body.put(F.NONCE, request.getPaymentReference());
        putIfSet(body, F.ERROR_URL, request.getErrorUrl() != null ? request.getErrorUrl() : request.getCancelUrl());
        putIfSet(body, F.NOTIFY_URL, request.getCallbackUrl());
        putIfSet(body, F.SUCCESS_URL, request.getSuccessUrl());
        Instant expires = request.getExpiresAt() != null ? request.getExpiresAt()
                : Instant.now().plus(Duration.ofMinutes(props.getSessionExpiryMinutes()));
        body.put(F.EXPIRE_DATE, formatExpireDate(expires));

        Map<String, Object> item = new LinkedHashMap<>();
        item.put(F.ITEM_NAME, request.getPackageName() != null ? request.getPackageName() : "Zey Drive");
        item.put(F.ITEM_QUANTITY, 1);
        item.put(F.ITEM_PRICE, price);
        item.put(F.ITEM_DESCRIPTION, request.getPackageDescription() != null && !request.getPackageDescription().isBlank()
                ? request.getPackageDescription() : (request.getPackageName() != null ? request.getPackageName() : "Zey Drive"));
        body.put(F.ITEMS, List.of(item));
        body.put(F.LANG, props.getLang());
        if (props.getPaymentMethods() != null && !props.getPaymentMethods().isEmpty()) {
            body.put(F.PAYMENT_METHODS, new ArrayList<>(props.getPaymentMethods()));
        }
        if (ArifPayProperties.isSet(props.getBeneficiaryAccount()) && ArifPayProperties.isSet(props.getBeneficiaryBank())) {
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("accountNumber", props.getBeneficiaryAccount());
            b.put("bank", props.getBeneficiaryBank());
            b.put(F.AMOUNT, price);
            body.put(F.BENEFICIARIES, List.of(b));
        }
        if (props.isSandbox()) {
            body.put(F.AMOUNT, price);
        }
        return body;
    }

    String formatExpireDate(Instant instant) {
        return EXPIRE_FORMAT.format(instant.atZone(ZoneId.of(props.getExpireZone())));
    }

    private GatewayInitResponse createSession(String path, Map<String, Object> body, String reference) {
        GatewayInitResponse r = post(path, body, reference);
        if ("failed".equals(r.getStatus())) return r;
        if (r.getGatewayReference() == null || r.getGatewayReference().isBlank()) {
            log.error("ArifPay create-session for {} returned no session id: {}", reference, r.getRawResponse());
            return failed("ArifPay returned no session id");
        }
        return r;
    }

    private GatewayInitResponse post(String path, Map<String, Object> body, String reference) {
        if (!props.isConfigured()) {
            return failed("ArifPay is not configured (ARIFPAY_API_KEY)");
        }
        String url = props.effectiveBaseUrl() + path;
        try {
            ResponseEntity<String> resp = restTemplate.exchange(url, HttpMethod.POST,
                    new HttpEntity<>(body, headers(true)), String.class);
            JsonNode root = parse(resp.getBody());
            Map<String, Object> raw = toMap(root);
            if (!resp.getStatusCode().is2xxSuccessful() || isErrorEnvelope(root)) {
                String msg = message(root, "ArifPay returned " + resp.getStatusCode().value());
                log.warn("ArifPay POST {} for {} failed: {}", path, reference, msg);
                return GatewayInitResponse.builder().status("failed").message(msg).rawResponse(raw).build();
            }
            log.info("ArifPay POST {} for {} ok", path, reference);
            return GatewayInitResponse.builder()
                    .status("pending")
                    .gatewayReference(text(root, F.SESSION_ID))
                    .checkoutUrl(text(root, F.PAYMENT_URL))
                    .message(message(root, null))
                    .rawResponse(raw)
                    .build();
        } catch (HttpStatusCodeException e) {
            JsonNode root = parse(e.getResponseBodyAsString());
            String msg = message(root, "ArifPay HTTP " + e.getStatusCode().value());
            log.warn("ArifPay POST {} for {} -> HTTP {}: {}", path, reference, e.getStatusCode().value(), msg);
            return GatewayInitResponse.builder().status("failed").message(msg).rawResponse(toMap(root)).build();
        } catch (Exception e) {
            log.error("ArifPay POST {} for {} error: {}", path, reference, e.getMessage());
            return failed("ArifPay unreachable: " + e.getMessage());
        }
    }

    // ------------------------------------------------------------------ status

    /**
     * Asks ArifPay for the session status: the session endpoint first, then the verify-transaction
     * endpoint. Network or parse problems return {@code pending} (never {@code failed}), so a flaky
     * gateway can never fail a payment the user may already have paid.
     */
    @Override
    public GatewayPaymentStatus verifyPaymentStatus(String sessionId) {
        if (!props.isConfigured() || sessionId == null || sessionId.isBlank()) {
            return GatewayPaymentStatus.builder().status("pending").rawStatus("NOT_CHECKED").build();
        }
        GatewayPaymentStatus primary = fetchStatus(props.getSessionStatusPath(), sessionId);
        if (primary != null && !"UNKNOWN".equals(primary.getRawStatus())) {
            return primary;
        }
        GatewayPaymentStatus fallback = fetchStatus(props.getVerifyTransactionPath(), sessionId);
        if (fallback != null) return fallback;
        return primary != null ? primary : GatewayPaymentStatus.builder().status("pending").rawStatus("ERROR").build();
    }

    private GatewayPaymentStatus fetchStatus(String pathTemplate, String sessionId) {
        if (pathTemplate == null || pathTemplate.isBlank()) return null;
        String url = props.effectiveBaseUrl() + pathTemplate.replace("{sessionId}",
                java.net.URLEncoder.encode(sessionId, java.nio.charset.StandardCharsets.UTF_8));
        try {
            ResponseEntity<String> resp = restTemplate.exchange(url, HttpMethod.GET,
                    new HttpEntity<>(headers(false)), String.class);
            JsonNode root = parse(resp.getBody());
            return toStatus(root);
        } catch (HttpStatusCodeException e) {
            log.warn("ArifPay GET {} -> HTTP {}", pathTemplate, e.getStatusCode().value());
            return null;
        } catch (Exception e) {
            log.warn("ArifPay GET {} error: {}", pathTemplate, e.getMessage());
            return null;
        }
    }

    /** Maps a status response (visible for tests). */
    GatewayPaymentStatus toStatus(JsonNode root) {
        String raw = text(root, F.STATUS);
        String mapped = mapStatus(raw);
        Long amountMinor = null;
        String amount = text(root, F.AMOUNT_PATHS);
        if (amount != null) {
            try {
                amountMinor = new BigDecimal(amount).setScale(2, RoundingMode.HALF_UP).movePointRight(2).longValueExact();
            } catch (Exception ignored) { }
        }
        return GatewayPaymentStatus.builder()
                .status(mapped)
                .rawStatus(raw == null ? "UNKNOWN" : raw)
                .providerTransactionId(text(root, F.TRANSACTION_ID))
                .amountMinor(amountMinor)
                .rawResponse(toMap(root))
                .build();
    }

    /** SUCCESS/COMPLETED/PAID → succeeded; FAILED/CANCELLED → failed; EXPIRED → expired; else pending. */
    public static String mapStatus(String raw) {
        if (raw == null) return "pending";
        String s = raw.trim().toUpperCase(Locale.ROOT);
        return switch (s) {
            case "SUCCESS", "SUCCESSFUL", "SUCCEEDED", "COMPLETED", "COMPLETE", "PAID", "APPROVED", "SETTLED" -> "succeeded";
            case "FAILED", "FAIL", "FAILURE", "CANCELLED", "CANCELED", "DECLINED", "REJECTED", "ERROR" -> "failed";
            case "EXPIRED", "TIMEOUT", "TIMED_OUT" -> "expired";
            default -> "pending";
        };
    }

    /** The nonce ArifPay echoes back, when it does. */
    public String nonceOf(Map<String, Object> raw) {
        return raw == null ? null : text(objectMapper.valueToTree(raw), F.NONCE_PATHS);
    }

    @Override
    public boolean verifySignature(String payload, String signature) {
        // ArifPay documents no webhook signature. The callback is a trigger only.
        return false;
    }

    // ------------------------------------------------------------------ helpers

    private HttpHeaders headers(boolean json) {
        HttpHeaders h = new HttpHeaders();
        if (json) h.setContentType(MediaType.APPLICATION_JSON);
        h.setAccept(List.of(MediaType.APPLICATION_JSON));
        h.set(HEADER_API_KEY, props.getApiKey());
        if (props.isSandbox() && ArifPayProperties.isSet(props.getSandboxSimMode())) {
            h.set(HEADER_SIM_MODE, props.getSandboxSimMode().trim().toUpperCase(Locale.ROOT));
        }
        return h;
    }

    static BigDecimal toMajor(Long amountMinor) {
        return BigDecimal.valueOf(amountMinor == null ? 0 : amountMinor, 2);
    }

    private JsonNode parse(String body) {
        if (body == null || body.isBlank()) return objectMapper.createObjectNode();
        try {
            return objectMapper.readTree(body);
        } catch (Exception e) {
            return objectMapper.createObjectNode().put("_raw", body.length() > 2000 ? body.substring(0, 2000) : body);
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> toMap(JsonNode node) {
        try {
            return node == null || !node.isObject() ? Map.of() : objectMapper.convertValue(node, Map.class);
        } catch (Exception e) {
            return Map.of();
        }
    }

    private static Map<String, Object> nullSafe(Map<String, Object> m) {
        return m == null ? Map.of() : m;
    }

    private static boolean isErrorEnvelope(JsonNode root) {
        JsonNode err = root.path("error");
        return (err.isBoolean() && err.booleanValue()) || (err.isTextual() && "true".equalsIgnoreCase(err.asText()));
    }

    private static String message(JsonNode root, String fallback) {
        String m = text(root, new String[]{"msg", "message", "data.msg", "data.message"});
        return m != null ? m : fallback;
    }

    /** First non-blank value among dotted paths. */
    static String text(JsonNode root, String[] paths) {
        if (root == null) return null;
        for (String p : paths) {
            JsonNode n = root;
            for (String part : p.split("\\.")) {
                n = n == null ? null : n.get(part);
            }
            if (n != null && !n.isNull() && !n.isContainerNode()) {
                String v = n.asText();
                if (v != null && !v.isBlank()) return v.trim();
            }
        }
        return null;
    }

    private static void putIfSet(Map<String, Object> body, String key, String value) {
        if (value != null && !value.isBlank()) body.put(key, value);
    }

    private static GatewayInitResponse failed(String message) {
        return GatewayInitResponse.builder().status("failed").message(message).build();
    }
}
