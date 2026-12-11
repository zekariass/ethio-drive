package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.ArifPayProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.gateway.ArifPayGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Re-checks open ArifPay payments with the gateway (modelled on VerifyEtReconciliationScheduler):
 * every run (default 2 min) for the first 30 min, then hourly until the session expiry plus a grace
 * period, then a last check and expiry. Success is only ever taken from ArifPay's status endpoint.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ArifPayReconciliationScheduler {

    private static final int BATCH = 200;

    private final PaymentRepository paymentRepository;
    private final ArifPayPaymentService arifPayPaymentService;
    private final PaymentFinalizationService finalizationService;
    private final ArifPayGatewayAdapter adapter;
    private final ArifPayProperties props;

    @Scheduled(initialDelayString = "${app.billing.arifpay.reconcile-initial-delay-ms:60000}",
               fixedDelayString = "${app.billing.arifpay.reconcile-interval-ms:120000}")
    public void reconcile() {
        if (!adapter.isConfigured()) return;
        List<Payment> open = paymentRepository.findOpenArifPayPayments(PageRequest.of(0, BATCH));
        if (open.isEmpty()) return;
        Instant now = Instant.now();
        int checked = 0;
        for (Payment p : open) {
            try {
                if (reconcileOne(p, now)) checked++;
            } catch (Exception e) {
                log.error("ArifPay reconciliation failed for {}: {}", p.getPaymentReference(), e.getMessage(), e);
            }
        }
        if (checked > 0) log.info("ArifPay reconciliation: checked {} of {} open payment(s)", checked, open.size());
    }

    /** Returns true when the gateway was queried. Visible for tests. */
    boolean reconcileOne(Payment p, Instant now) {
        Instant created = p.getCreatedAt() != null ? p.getCreatedAt() : now;
        if (p.getGatewayReference() == null || p.getGatewayReference().isBlank()) {
            if (created.plus(Duration.ofMinutes(10)).isBefore(now)) {
                finalizationService.expireOpenOnlinePayment(p.getId(), "gateway_session_missing");
            }
            return false;
        }
        Instant expires = p.getPaymentExpiresAt() != null ? p.getPaymentExpiresAt()
                : created.plus(Duration.ofMinutes(props.getSessionExpiryMinutes()));
        Instant giveUpAt = expires.plus(Duration.ofMinutes(props.getExpiryGraceMinutes()));

        if (now.isAfter(giveUpAt)) {
            FinalizationResult r = arifPayPaymentService.refresh(p, false);
            if (r.getOutcome() == FinalizationResult.Outcome.PENDING) {
                finalizationService.expireOpenOnlinePayment(p.getId(), "gateway_session_expired");
            }
            return true;
        }

        boolean fastPhase = created.plus(Duration.ofMinutes(props.getReconcileFastPhaseMinutes())).isAfter(now);
        Instant last = p.getLastGatewayCheckAt();
        boolean due = fastPhase || last == null
                || last.plus(Duration.ofMinutes(props.getReconcileSlowIntervalMinutes())).isBefore(now.plusSeconds(5));
        if (!due) return false;
        arifPayPaymentService.refresh(p, false);
        return true;
    }
}
