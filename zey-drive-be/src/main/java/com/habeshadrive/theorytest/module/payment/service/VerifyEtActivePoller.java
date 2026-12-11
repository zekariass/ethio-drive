package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class VerifyEtActivePoller {

    private final VerifyEtAdapter verifyEtAdapter;
    private final VerifyEtProperties verifyEtProperties;
    private final PaymentVerificationRepository paymentVerificationRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentFinalizationService paymentFinalizationService;

    @Async
    public void pollUntilTerminalOrTimeout(Long verificationId, UUID requestId) {
        long initialDelay = verifyEtProperties.getActivePollInitialDelayMs();
        double multiplier = verifyEtProperties.getActivePollBackoffMultiplier();
        Duration maxDuration = Duration.ofMinutes(verifyEtProperties.getActivePollMaxDurationMinutes());
        long maxDelay = verifyEtProperties.getActivePollMaxDelayMs();

        Instant deadline = Instant.now().plus(maxDuration);
        long currentDelay = initialDelay;

        log.info("Active polling started for verification {} requestId {} — max duration {}min",
                verificationId, requestId, maxDuration.toMinutes());

        while (Instant.now().isBefore(deadline)) {
            try {
                Thread.sleep(currentDelay);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                log.warn("Active polling interrupted for verification {}", verificationId);
                return;
            }

            if (Instant.now().isAfter(deadline)) break;

            NormalizedVerifyEtResult result;
            try {
                result = verifyEtAdapter.fetchResult(requestId);
            } catch (Exception e) {
                log.warn("Active poll fetch failed for {}: {} — will retry", verificationId, e.getMessage());
                currentDelay = Math.min((long) (currentDelay * multiplier), maxDelay);
                continue;
            }

            if (result == null) {
                currentDelay = Math.min((long) (currentDelay * multiplier), maxDelay);
                continue;
            }

            if (result.isTerminal()) {
                log.info("Active polling got terminal result for verification {} — finalizing", verificationId);
                paymentFinalizationService.applyTerminalVerification(
                        verificationId, result, PaymentFinalizationService.ResultSource.POLLER);
                return;
            }

            String status = result.getProcessingStatus();
            log.debug("Active poll for verification {} — still {} (next poll in {}ms)",
                    verificationId, status, Math.min((long) (currentDelay * multiplier), maxDelay));
            currentDelay = Math.min((long) (currentDelay * multiplier), maxDelay);
        }

        log.warn("Active polling timed out after {}min for verification {} — setting review_required",
                maxDuration.toMinutes(), verificationId);
        markAsReviewRequired(verificationId);
    }

    private void markAsReviewRequired(Long verificationId) {
        PaymentVerification verification = paymentVerificationRepository.findById(verificationId)
                .orElse(null);
        if (verification == null) return;

        if (verification.isTerminalApplied()) {
            log.info("Verification {} already finalized before timeout — skipping review", verificationId);
            return;
        }

        Payment payment = paymentRepository.findById(verification.getPayment().getId())
                .orElse(null);
        if (payment == null) return;

        if ("succeeded".equals(payment.getStatus())) {
            log.info("Payment {} already succeeded before timeout — skipping review", payment.getId());
            return;
        }

        Instant now = Instant.now();
        payment.setStatus("review_required");
        payment.setVerificationFailureCode("queued_timeout");
        paymentRepository.save(payment);

        verification.setProviderProcessingStatus("unknown");
        verification.setTerminalOutcome("queued_timeout_review");
        verification.setTerminalAppliedAt(now);
        verification.setCompletedAt(now);
        paymentVerificationRepository.save(verification);

        log.info("Verification {} moved to review_required (queued_timeout) for payment {}",
                verificationId, payment.getId());
    }
}
