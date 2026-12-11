package com.habeshadrive.theorytest.module.payment.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.domain.WebhookEvent;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.ChapaGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import com.habeshadrive.theorytest.module.payment.repository.WebhookEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BillingWebhookService {

    private final WebhookEventRepository webhookEventRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentVerificationRepository paymentVerificationRepository;
    private final ChapaGatewayAdapter onlinePaymentGatewayAdapter;
    private final VerifyEtAdapter verifyEtAdapter;
    private final PaymentFinalizationService paymentFinalizationService;
    private final ObjectMapper objectMapper;

    /**
     * Process an incoming Chapa webhook/callback.
     * Steps:
     * 1. Verify signature
     * 2. Save webhook event (idempotent)
     * 3. Process event (verify payment status, finalize)
     * 4. Update webhook event status
     */
    public void processChapaWebhook(String payload, String signature) {
        // 1. Verify signature
        boolean signatureValid = onlinePaymentGatewayAdapter.verifySignature(payload, signature);
        if (!signatureValid) {
            log.warn("Chapa webhook signature verification failed");
            throw new SecurityException("Invalid webhook signature");
        }

        // Parse payload
        JsonNode root;
        try {
            root = objectMapper.readTree(payload);
        } catch (Exception e) {
            log.error("Failed to parse Chapa webhook payload: {}", e.getMessage());
            throw new IllegalArgumentException("Invalid payload");
        }

        String txRef = root.path("tx_ref").asText("");
        String eventType = root.path("event").asText("payment.completed");
        String providerEventId = txRef + "-" + System.currentTimeMillis();

        // 2. Save webhook event (idempotent)
        WebhookEvent webhookEvent;
        try {
            webhookEvent = WebhookEvent.builder()
                    .sourceType("ONLINE_PAYMENT_GATEWAY")
                    .providerCode("CHAPA")
                    .providerEventId(providerEventId)
                    .eventType(eventType)
                    .rawPayload(payload)
                    .signatureVerified(true)
                    .processingStatus("received")
                    .build();
            webhookEvent = webhookEventRepository.save(webhookEvent);
        } catch (DataIntegrityViolationException e) {
            log.info("Duplicate Chapa webhook event: {} — ignoring", providerEventId);
            return;
        }

        // 3. Process event
        try {
            processChapaEvent(webhookEvent, txRef);
            webhookEvent.setProcessingStatus("processed");
            webhookEvent.setProcessedAt(Instant.now());
        } catch (Exception e) {
            log.error("Failed to process Chapa webhook for tx_ref {}: {}", txRef, e.getMessage(), e);
            webhookEvent.setProcessingStatus("failed");
            webhookEvent.setErrorMessage(e.getMessage());
        }

        // 4. Update webhook event status
        webhookEventRepository.save(webhookEvent);
    }

    @Transactional
    public void processChapaEvent(WebhookEvent webhookEvent, String txRef) {
        if (txRef == null || txRef.isEmpty()) {
            log.warn("Chapa webhook missing tx_ref — cannot process");
            return;
        }

        // Find payment by payment_reference (tx_ref)
        Optional<Payment> paymentOpt = paymentRepository.findByPaymentReference(txRef);
        if (paymentOpt.isEmpty()) {
            log.warn("No payment found for tx_ref {}", txRef);
            return;
        }

        Payment payment = paymentOpt.get();
        webhookEvent.setPaymentId(payment.getId());

        // Skip if already succeeded
        if ("succeeded".equals(payment.getStatus())) {
            log.info("Payment {} already succeeded — skipping webhook processing", payment.getId());
            return;
        }

        // Verify payment status with gateway
        OnlinePaymentGatewayAdapter.GatewayPaymentStatus status =
                onlinePaymentGatewayAdapter.verifyPaymentStatus(txRef);

        if ("succeeded".equals(status.getStatus())) {
            payment.setStatus("succeeded");
            payment.setProviderTransactionId(status.getProviderTransactionId());
            payment.setPaidAt(Instant.now());
            payment = paymentRepository.save(payment);

            // Finalize: create entitlement
            paymentFinalizationService.finalizePayment(
                    payment, payment.getJurisdiction(), payment.getSubscriptionPackage());

            log.info("Payment {} succeeded via Chapa webhook", payment.getId());
        } else if ("failed".equals(status.getStatus())) {
            payment.setStatus("failed");
            payment.setFailedAt(Instant.now());
            paymentRepository.save(payment);
            log.info("Payment {} failed via Chapa webhook", payment.getId());
        }
        // If pending, do nothing — wait for next webhook or manual check
    }

    /**
     * Idempotently process a Verify.et webhook delivery.
     * Uses X-Webhook-Delivery-Id as the idempotency key.
     * Verify.et optionally signs webhooks with HMAC-SHA256 (X-Webhook-Signature).
     * The payload is treated as a trigger and the final result is re-fetched
     * from Verify.et by requestId before finalizing.
     */
    public void processVerifyEtWebhook(
            String deliveryId, String eventType, String payload, boolean signatureVerified) {

        // 1. Idempotent persist
        WebhookEvent webhookEvent;
        try {
            webhookEvent = WebhookEvent.builder()
                    .sourceType("MANUAL_TRANSFER_VERIFIER")
                    .providerCode(VerifyEtAdapter.PROVIDER_CODE)
                    .providerEventId(deliveryId)
                    .eventType(eventType != null ? eventType : "verification.result")
                    .rawPayload(payload)
                    .signatureVerified(signatureVerified)
                    .processingStatus("received")
                    .build();
            webhookEvent = webhookEventRepository.save(webhookEvent);
        } catch (DataIntegrityViolationException dup) {
            log.info("Duplicate Verify.et webhook delivery {} — ignoring", deliveryId);
            return;
        }

        try {
            processVerifyEtEvent(webhookEvent, payload, signatureVerified);
            webhookEvent.setProcessingStatus("processed");
            webhookEvent.setProcessedAt(Instant.now());
        } catch (Exception e) {
            log.error("Verify.et webhook {} processing failed: {}", deliveryId, e.getMessage(), e);
            webhookEvent.setProcessingStatus("failed");
            webhookEvent.setErrorMessage(e.getMessage());
        }
        webhookEventRepository.save(webhookEvent);
    }

    @Transactional
    public void processVerifyEtEvent(WebhookEvent webhookEvent, String payload, boolean signatureVerified) {
        // Extract requestId from payload
        UUID requestId = extractRequestId(payload);
        if (requestId == null) {
            log.warn("Verify.et webhook {} has no requestId — cannot correlate", webhookEvent.getProviderEventId());
            return;
        }

        Optional<PaymentVerification> verificationOpt =
                paymentVerificationRepository.findByVerifyRequestId(requestId);
        if (verificationOpt.isEmpty()) {
            log.warn("No PaymentVerification found for requestId {} (deliveryId={})",
                    requestId, webhookEvent.getProviderEventId());
            return;
        }
        PaymentVerification verification = verificationOpt.get();
        webhookEvent.setPaymentId(verification.getPayment().getId());

        if (verification.isTerminalApplied()) {
            log.info("Verification {} already finalized — ignoring webhook {}",
                    verification.getId(), webhookEvent.getProviderEventId());
            return;
        }

        NormalizedVerifyEtResult result;
        if (signatureVerified) {
            result = parseWebhookPayload(payload, requestId);
        } else {
            log.debug("Webhook {} unsigned (expected) — re-fetching result for requestId {}",
                    webhookEvent.getProviderEventId(), requestId);
            result = verifyEtAdapter.fetchResult(requestId);
        }

        if (result == null || !result.isTerminal()) {
            log.info("Verify.et result for requestId {} not yet terminal — skipping finalization", requestId);
            return;
        }

        paymentFinalizationService.applyTerminalVerification(
                verification.getId(), result, PaymentFinalizationService.ResultSource.WEBHOOK);
    }

    private UUID extractRequestId(String payload) {
        try {
            JsonNode root = objectMapper.readTree(payload);
            String raw = root.path("requestId").asText(null);
            if (raw == null || raw.isBlank()) return null;
            return UUID.fromString(raw);
        } catch (Exception e) {
            log.warn("Could not extract requestId from webhook payload: {}", e.getMessage());
            return null;
        }
    }

    private NormalizedVerifyEtResult parseWebhookPayload(String payload, UUID requestId) {
        try {
            JsonNode root = objectMapper.readTree(payload);
            JsonNode verification = root.path("verification");
            String processingStatus = verification.path("processingStatus").asText(
                    root.path("processingStatus").asText("completed"));
            String status = verification.path("status").asText(null);
            boolean verified = verification.path("verified").asBoolean(false);

            NormalizedVerifyEtResult.NormalizedVerifyEtResultBuilder builder =
                    NormalizedVerifyEtResult.builder()
                            .requestId(requestId.toString())
                            .processingStatus(processingStatus)
                            .status(status)
                            .verified(verified)
                            .rawPayload(objectMapper.convertValue(root, java.util.Map.class));

            JsonNode data = root.path("data");
            if (data.isArray() && !data.isEmpty()) {
                JsonNode first = data.get(0);
                builder.bank(first.path("bank").asText(null));
                String txNum = first.path("transactionNumber").asText(null);
                String rcptNum = first.path("receiptNumber").asText(null);
                String refNum = first.path("referenceNumber").asText(
                        first.path("reference").asText(null));
                if (txNum != null && !txNum.isBlank()) builder.transactionNumber(txNum);
                if (rcptNum != null && !rcptNum.isBlank()) builder.receiptNumber(rcptNum);
                if (refNum != null && !refNum.isBlank()) builder.referenceNumber(refNum);
                builder.currency(first.path("currency").asText(null));
                if (first.path("amount").isNumber()) builder.amount(first.path("amount").decimalValue());
                if (first.path("settlementAccountMatch").isObject()) {
                    JsonNode sam = first.path("settlementAccountMatch");
                    builder.settlementAccountMatch(com.habeshadrive.theorytest.module.payment.gateway.SettlementAccountMatch.builder()
                            .matched(sam.path("matched").isBoolean() ? sam.path("matched").booleanValue() : null)
                            .ambiguous(sam.path("ambiguous").isBoolean() ? sam.path("ambiguous").booleanValue() : null)
                            .matchConfidence(sam.path("matchConfidence").asText(null))
                            .reason(sam.path("reason").asText(null))
                            .build());
                }
                if (first.path("confirmationHistory").isObject()) {
                    JsonNode ch = first.path("confirmationHistory");
                    builder.confirmationHistory(com.habeshadrive.theorytest.module.payment.gateway.ConfirmationHistory.builder()
                            .confirmedBefore(ch.path("confirmedBefore").isBoolean() ? ch.path("confirmedBefore").booleanValue() : null)
                            .isFirstConfirmation(ch.path("isFirstConfirmation").isBoolean() ? ch.path("isFirstConfirmation").booleanValue() : null)
                            .build());
                }
                String ts = first.path("timestamp").asText(
                        first.path("paymentDateIsoUtc").asText(null));
                if (ts != null && !ts.isBlank()) {
                    try { builder.providerTransactionAt(Instant.parse(ts)); }
                    catch (Exception ignored) { }
                }
            }
            return builder.build();
        } catch (Exception e) {
            log.error("Failed to parse Verify.et webhook payload: {}", e.getMessage(), e);
            return null;
        }
    }
}
