package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties;
import com.habeshadrive.theorytest.module.payment.service.BillingWebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

@Slf4j
@RestController
@RequestMapping("/api/v1/webhooks/billing")
@RequiredArgsConstructor
public class BillingWebhookController {

    private final BillingWebhookService billingWebhookService;
    private final VerifyEtProperties verifyEtProperties;

    @PostMapping("/chapa")
    public ResponseEntity<String> handleChapaWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "X-Chapa-Signature", required = false) String signature,
            @RequestHeader(value = "Authorization", required = false) String authorization) {

        log.info("Received Chapa webhook callback");

        // Chapa may send signature in either header; try both
        String sig = signature != null ? signature : authorization;

        if (sig == null || sig.isEmpty()) {
            log.warn("Chapa webhook missing signature header");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Missing signature");
        }

        try {
            billingWebhookService.processChapaWebhook(payload, sig);
            return ResponseEntity.ok("OK");
        } catch (SecurityException e) {
            log.warn("Chapa webhook signature verification failed: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid signature");
        } catch (Exception e) {
            log.error("Error processing Chapa webhook: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Error");
        }
    }

    @PostMapping("/verify-et")
    public ResponseEntity<String> handleVerifyEtWebhook(
            @RequestHeader(value = "X-Webhook-Delivery-Id", required = false) String deliveryId,
            @RequestHeader(value = "X-Webhook-Signature", required = false) String signature,
            @RequestHeader(value = "X-Webhook-Event", required = false) String eventType,
            @RequestHeader(value = "X-Webhook-Timestamp", required = false) String timestamp,
            @RequestHeader(value = "X-Webhook-Test", required = false) String testFlag,
            @RequestBody byte[] rawBody) {

        log.info("Verify.et webhook received — deliveryId={}, event={}, timestamp={}, test={}, bodySize={}",
                deliveryId, eventType, timestamp, testFlag, rawBody != null ? rawBody.length : 0);

        if (deliveryId == null || deliveryId.isBlank()) {
            log.warn("Verify.et webhook received without X-Webhook-Delivery-Id — ignoring");
            return ResponseEntity.badRequest().body("Missing X-Webhook-Delivery-Id");
        }

        boolean signatureVerified = false;
        String signingSecret = verifyEtProperties.getWebhookSigningSecret();

        if (signingSecret != null && !signingSecret.isBlank()) {
            if (signature == null || signature.isBlank()) {
                if (verifyEtProperties.isRequireWebhookSignature()) {
                    log.warn("Verify.et webhook {} missing signature — rejected", deliveryId);
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Missing signature");
                }
            } else {
                signatureVerified = verifyHmacSignature(timestamp, rawBody, signature, signingSecret);
                if (!signatureVerified && verifyEtProperties.isRequireWebhookSignature()) {
                    log.warn("Verify.et webhook {} invalid HMAC — rejected", deliveryId);
                    return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid signature");
                }
            }
        }

        try {
            String payload = new String(rawBody, StandardCharsets.UTF_8);
            billingWebhookService.processVerifyEtWebhook(deliveryId, eventType, payload, signatureVerified);
            return ResponseEntity.ok("OK");
        } catch (Exception e) {
            log.error("Verify.et webhook {} processing failed: {}", deliveryId, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Error");
        }
    }

    boolean verifyHmacSignature(String timestamp, byte[] body, String receivedSig, String secret) {
        try {
            if (timestamp == null || timestamp.isBlank()) return false;
            if (!receivedSig.startsWith("sha256=")) return false;
            byte[] suppliedBytes = HexFormat.of().parseHex(receivedSig.substring(7));
            String bodyStr = new String(body, StandardCharsets.UTF_8);
            byte[] signingInput = (timestamp + "." + bodyStr).getBytes(StandardCharsets.UTF_8);
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal(signingInput);
            return MessageDigest.isEqual(expected, suppliedBytes);
        } catch (Exception e) {
            log.error("HMAC verification failed: {}", e.getMessage());
            return false;
        }
    }
}
