package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class VerifyEtReconciliationScheduler {

    private final PaymentVerificationRepository paymentVerificationRepository;
    private final PaymentFinalizationService paymentFinalizationService;
    private final VerifyEtAdapter verifyEtAdapter;
    private final com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties verifyEtProperties;

    @Scheduled(fixedDelayString = "${verify-et.reconciliation-interval-ms:120000}")
    public void reconcileActiveAttempts() {
        if (!verifyEtAdapter.isConfigured()) return;

        Duration staleAfter = Duration.ofMinutes(verifyEtProperties.getStaleAfterMinutes());
        Duration maxAge = Duration.ofHours(verifyEtProperties.getMaxAgeHours());

        Instant cutoff = Instant.now().minus(staleAfter);
        List<PaymentVerification> stale = paymentVerificationRepository.findStaleActiveAttempts(cutoff);

        if (stale.isEmpty()) return;
        log.info("Reconciliation: polling {} stale Verify.et attempt(s)", stale.size());

        for (PaymentVerification pv : stale) {
            if (pv.getVerifyRequestId() == null) {
                log.warn("Stale attempt {} has no verifyRequestId — marking as abandoned", pv.getId());
                pv.setProviderProcessingStatus("unknown");
                pv.setTerminalOutcome("abandoned_no_request_id");
                pv.setTerminalAppliedAt(Instant.now());
                pv.setCompletedAt(Instant.now());
                paymentVerificationRepository.save(pv);
                continue;
            }

            if (pv.getCreatedAt() != null && pv.getCreatedAt().isBefore(Instant.now().minus(maxAge))) {
                log.warn("Attempt {} is older than {}h — abandoning", pv.getId(), maxAge.toHours());
                pv.setProviderProcessingStatus("unknown");
                pv.setTerminalOutcome("abandoned");
                pv.setTerminalAppliedAt(Instant.now());
                paymentVerificationRepository.save(pv);
                continue;
            }

            try {
                NormalizedVerifyEtResult result = verifyEtAdapter.fetchResult(pv.getVerifyRequestId());
                if (result == null) continue;

                if (!result.isTerminal()) {
                    String status = result.getProcessingStatus();
                    if (status != null && !status.equals(pv.getProviderProcessingStatus())) {
                        pv.setProviderProcessingStatus(status);
                        paymentVerificationRepository.save(pv);
                    }
                    continue;
                }

                paymentFinalizationService.applyTerminalVerification(
                        pv.getId(), result, PaymentFinalizationService.ResultSource.POLLER);

            } catch (Exception e) {
                log.error("Reconciliation failed for attempt {}: {}", pv.getId(), e.getMessage(), e);
            }
        }
    }
}
