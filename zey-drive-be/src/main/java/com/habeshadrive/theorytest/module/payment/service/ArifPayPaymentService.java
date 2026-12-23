package com.habeshadrive.theorytest.module.payment.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.auth.util.EthiopianPhoneUtils;
import com.habeshadrive.theorytest.module.payment.config.ArifPayProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentProvider;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.domain.WebhookEvent;
import com.habeshadrive.theorytest.module.payment.gateway.ArifPayGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayInitRequest;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayInitResponse;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayPaymentStatus;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.WebhookEventRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * ArifPay flow (CONTRACT §8): create a hosted checkout or a Telebirr USSD push, then confirm the
 * result <b>only</b> by asking ArifPay for the session status (webhook = trigger, plus client polling
 * and {@link ArifPayReconciliationScheduler}). All finalization goes through
 * {@link PaymentFinalizationService#applyOnlineGatewayResult}, which is idempotent.
 * <p>
 * Not {@code @Transactional}: the payment row is committed before the gateway call, so a fast
 * notify callback always finds it.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ArifPayPaymentService {

    public static final String METHOD_CHECKOUT = "ARIFPAY_CHECKOUT";
    public static final String METHOD_TELEBIRR = "ARIFPAY_TELEBIRR";
    public static final String WEBHOOK_PATH = "/api/v1/webhooks/billing/arifpay";
    /** A status check for one payment runs at most this often when triggered by polls/webhooks. */
    static final Duration CHECK_COOLDOWN = Duration.ofSeconds(8);
    /** Webhooks are unauthenticated: throttle them lightly, but never behind a recent client poll. */
    static final Duration WEBHOOK_COOLDOWN = Duration.ofSeconds(2);

    private final ArifPayGatewayAdapter adapter;
    private final ArifPayProperties props;
    private final PaymentRepository paymentRepository;
    private final WebhookEventRepository webhookEventRepository;
    private final PaymentFinalizationService finalizationService;
    private final ObjectMapper objectMapper;

    @Value("${app.backend-base-url:}")
    private String backendBaseUrl;

    private final Map<Long, Instant> lastCheck = new ConcurrentHashMap<>();
    private final Map<Long, Instant> lastWebhookCheck = new ConcurrentHashMap<>();

    public record Created(Payment payment, String checkoutUrl, String message) { }

    /**
     * Creates the payment row, opens the ArifPay session and stores its session id as gateway_reference.
     * Throws BadRequestException when ArifPay refuses (the payment is then marked failed).
     */
    public Created create(UUID userId, User user, SubscriptionPackage pkg, PaymentMethod method,
                          com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction jurisdiction,
                          String checkoutMethod, String rawPhone, String idempotencyKey, String reference,
                          String packageName,
                          com.habeshadrive.theorytest.module.referral.service.ReferralService.Quote quote) {
        if (!adapter.isConfigured()) {
            throw new BadRequestException("Online payment is not available right now (ArifPay is not configured)");
        }
        boolean telebirr = METHOD_TELEBIRR.equals(checkoutMethod);
        String phone = null;
        if (rawPhone != null && !rawPhone.isBlank()) {
            phone = EthiopianPhoneUtils.normalize(rawPhone);
        } else if (user != null && user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank()) {
            try {
                phone = EthiopianPhoneUtils.normalize(user.getPhoneNumber());
            } catch (BadRequestException ignored) { /* non-Ethiopian stored number: omit */ }
        }
        if (telebirr && phone == null) {
            throw new BadRequestException("phone is required for ARIFPAY_TELEBIRR");
        }

        Instant now = Instant.now();
        Instant expiresAt = now.plus(Duration.ofMinutes(props.getSessionExpiryMinutes()));
        long amount = quote != null ? quote.payableMinor() : pkg.effectivePriceMinor(now);

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("method", checkoutMethod);
        snapshot.put("packageCode", pkg.getCode());
        snapshot.put("listPriceMinor", pkg.getAmountMinor());
        if (amount != pkg.getAmountMinor()) snapshot.put("salePriceMinor", amount);
        if (quote != null && quote.referred()) snapshot.put("referralCode", quote.code());
        if (phone != null) snapshot.put("phoneMasked", mask(phone));

        Payment payment = Payment.builder()
                .userId(userId)
                .jurisdiction(jurisdiction)
                .subscriptionPackage(pkg)
                .paymentMethodRef(method)
                .paymentReference(reference)
                .idempotencyKey(idempotencyKey)
                .paymentChannel("ONLINE_PAYMENT")
                .checkoutMethod(checkoutMethod)
                .amountMinor((long) amount)
                .currency(pkg.getCurrency())
                .status("initiated")
                .subscriptionPeriodSnapshot(pkg.getPeriod())
                .durationMonthsSnapshot(pkg.getDurationMonths())
                .durationDaysSnapshot(pkg.getDurationDays())
                .paymentExpiresAt(expiresAt)
                .paymentInstructionSnapshot(snapshot)
                .build();
        if (quote != null) com.habeshadrive.theorytest.module.referral.service.ReferralService.applyTo(payment, quote);
        payment = paymentRepository.save(payment);

        String returnBase = publicWebUrl() + "/payment/return?ref=" + enc(reference);
        GatewayInitRequest req = GatewayInitRequest.builder()
                .paymentReference(reference)
                .amountMinor((long) amount)
                .currency(pkg.getCurrency())
                .userEmail(user != null ? user.getEmail() : null)
                .userFullName(user != null ? user.getFullName() : null)
                .phone(phone)
                .successUrl(returnBase)
                .cancelUrl(returnBase + "&status=cancelled")
                .errorUrl(returnBase + "&status=error")
                .callbackUrl(notifyUrl(reference))
                .expiresAt(expiresAt)
                .packageName(packageName != null && !packageName.isBlank() ? packageName : pkg.getCode())
                .packageDescription("Zey Drive " + pkg.getCode())
                .build();

        GatewayInitResponse resp = telebirr ? adapter.initializeTelebirrUssd(req) : adapter.initializeCheckout(req);
        if ("failed".equals(resp.getStatus())) {
            payment.setStatus("failed");
            payment.setFailedAt(Instant.now());
            payment.setVerificationFailureCode("gateway_init_failed");
            payment.setVerificationFailureDetails(resp.getMessage() != null ? Map.of("message", resp.getMessage()) : null);
            paymentRepository.save(payment);
            throw new BadRequestException("Could not start the ArifPay payment: " + resp.getMessage());
        }

        payment.setGatewayReference(resp.getGatewayReference());
        payment.setStatus("pending");
        Map<String, Object> snap = new HashMap<>(snapshot);
        if (resp.getCheckoutUrl() != null) snap.put("checkoutUrl", resp.getCheckoutUrl());
        payment.setPaymentInstructionSnapshot(snap);
        Map<String, Object> ctx = new HashMap<>();
        ctx.put("init", resp.getRawResponse() != null ? resp.getRawResponse() : Map.of());
        payment.setVerificationContextSnapshot(ctx);
        payment = paymentRepository.save(payment);
        log.info("ArifPay {} payment {} created: session={}", checkoutMethod, reference, resp.getGatewayReference());

        String message = telebirr
                ? "Approve the payment in the Telebirr prompt on your phone"
                : "Complete the payment on the ArifPay page";
        return new Created(payment, telebirr ? null : resp.getCheckoutUrl(), message);
    }

    /**
     * Asks ArifPay for the status and applies it. Used by client polls (with {@code respectCooldown}),
     * webhook triggers and the reconciliation scheduler.
     */
    public FinalizationResult refresh(Payment payment, boolean respectCooldown) {
        return refresh(payment, respectCooldown ? CHECK_COOLDOWN : Duration.ZERO, lastCheck);
    }

    private FinalizationResult refresh(Payment payment, Duration cooldown, Map<Long, Instant> throttle) {
        if (payment == null || payment.getId() == null) return FinalizationResult.pending();
        if ("succeeded".equals(payment.getStatus())) return FinalizationResult.alreadyApplied();
        if (payment.getGatewayReference() == null || payment.getGatewayReference().isBlank()) {
            return FinalizationResult.pending();
        }
        Instant now = Instant.now();
        if (!cooldown.isZero()) {
            Instant last = throttle.get(payment.getId());
            if (last != null && last.plus(cooldown).isAfter(now)) return FinalizationResult.pending();
        }
        throttle.put(payment.getId(), now);
        if (throttle.size() > 10_000) throttle.clear();

        GatewayPaymentStatus status = adapter.verifyPaymentStatus(payment.getGatewayReference());
        String nonce = adapter.nonceOf(status.getRawResponse());
        if (nonce != null && !nonce.equals(payment.getPaymentReference())) {
            log.warn("ArifPay session {} reports nonce {} but payment is {} — ignoring status",
                    payment.getGatewayReference(), nonce, payment.getPaymentReference());
            return FinalizationResult.pending();
        }
        return finalizationService.applyOnlineGatewayResult(payment.getId(), status, PaymentProvider.ARIFPAY);
    }

    /**
     * Notify callback: stored in webhook_events, then used only as a trigger to re-check the gateway.
     * Never trusts the body. Returns a short outcome string for the log/response.
     */
    public String handleWebhook(String ref, String body) {
        String payload = body == null ? "" : body;
        WebhookEvent event = WebhookEvent.builder()
                .sourceType("ONLINE_PAYMENT_GATEWAY")
                .providerCode(ArifPayGatewayAdapter.PROVIDER_CODE)
                .providerEventId(UUID.randomUUID().toString())
                .eventType("arifpay.notify")
                .rawPayload(payload.length() > 100_000 ? payload.substring(0, 100_000) : payload)
                .signatureVerified(false)
                .processingStatus("received")
                .build();
        event = webhookEventRepository.save(event);

        String outcome;
        try {
            Optional<Payment> payment = correlate(ref, payload);
            if (payment.isEmpty()) {
                outcome = "unmatched";
            } else {
                Payment p = payment.get();
                event.setPaymentId(p.getId());
                if (!isArifPay(p)) {
                    outcome = "not_arifpay";
                } else {
                    FinalizationResult r = refresh(p, WEBHOOK_COOLDOWN, lastWebhookCheck);
                    outcome = r.getOutcome().name().toLowerCase();
                }
            }
            event.setProcessingStatus("processed");
        } catch (Exception e) {
            log.error("ArifPay webhook processing failed: {}", e.getMessage(), e);
            event.setProcessingStatus("failed");
            event.setErrorMessage(e.getMessage());
            outcome = "error";
        }
        event.setProcessedAt(Instant.now());
        webhookEventRepository.save(event);
        log.info("ArifPay notify ref={} -> {}", ref, outcome);
        return outcome;
    }

    private Optional<Payment> correlate(String ref, String body) {
        if (ref != null && !ref.isBlank()) {
            Optional<Payment> p = paymentRepository.findByPaymentReference(ref.trim());
            if (p.isPresent()) return p;
        }
        try {
            JsonNode root = objectMapper.readTree(body == null || body.isBlank() ? "{}" : body);
            for (String path : new String[]{"nonce", "data.nonce", "paymentReference"}) {
                String v = text(root, path);
                if (v != null) {
                    Optional<Payment> p = paymentRepository.findByPaymentReference(v);
                    if (p.isPresent()) return p;
                }
            }
            for (String path : new String[]{"sessionId", "SessionId", "uuid", "data.sessionId", "data.uuid", "data.SessionId"}) {
                String v = text(root, path);
                if (v != null) {
                    Optional<Payment> p = paymentRepository.findByGatewayReference(v);
                    if (p.isPresent()) return p;
                }
            }
        } catch (Exception ignored) {
            // Not JSON (form post?) — only the ref query parameter can correlate.
        }
        return Optional.empty();
    }

    /** Uses the plain checkout_method column, so it is safe outside a session (no lazy loading). */
    static boolean isArifPay(Payment p) {
        return p.getCheckoutMethod() != null && p.getCheckoutMethod().startsWith("ARIFPAY");
    }

    private static String text(JsonNode root, String path) {
        JsonNode n = root;
        for (String part : path.split("\\.")) n = n == null ? null : n.get(part);
        return n == null || n.isNull() || n.isContainerNode() || n.asText().isBlank() ? null : n.asText().trim();
    }

    String notifyUrl(String reference) {
        String base = ArifPayProperties.isSet(props.getNotifyUrl()) ? props.getNotifyUrl().trim()
                : trimSlash(backendBaseUrl) + WEBHOOK_PATH;
        return base + (base.contains("?") ? "&" : "?") + "ref=" + enc(reference);
    }

    String publicWebUrl() {
        return trimSlash(ArifPayProperties.isSet(props.getPublicWebUrl()) ? props.getPublicWebUrl() : "http://localhost:3000");
    }

    private static String trimSlash(String s) {
        if (s == null) return "";
        s = s.trim();
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }

    static String mask(String phone) {
        return phone.length() <= 4 ? "****" : "*".repeat(phone.length() - 4) + phone.substring(phone.length() - 4);
    }
}
