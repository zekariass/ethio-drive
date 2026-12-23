package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminRefundResponse;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.referral.service.ReferralService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Back office → Payments → Refund. The money goes back by hand (Telebirr, bank, ArifPay dashboard); this
 * keeps the records right in one step: the payment is marked refunded, the access it paid for is taken
 * back, and the partner's commission is cancelled if it is still owed.
 *
 * <p>Access: one entitlement can be paid for by several payments (each renewal extends it). The refund
 * removes only this payment's time, by replaying the other payments the way they were applied
 * ({@link PaymentFinalizationService}); a lifetime is ended only when this payment bought it. The receipt
 * stays recorded on the payment, so it can never give access again.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentRefundService {

    /** Rows written in one payment's finalization are this close in time. */
    static final Duration SAME_MOMENT = Duration.ofMinutes(10);
    private static final Duration TOLERANCE = Duration.ofSeconds(1);

    private final PaymentRepository paymentRepository;
    private final EntitlementRepository entitlementRepository;
    private final ReferralService referralService;
    private final TransactionLocks transactionLocks;
    private final AdminPaymentVerificationService adminPaymentVerificationService;
    private final ReceiptGuard receiptGuard;

    @Transactional
    public AdminRefundResponse refund(UUID adminUserId, Long paymentId, String reason, String refundReference) {
        if (reason == null || reason.isBlank()) throw new BadRequestException("Give the reason for the refund");
        Payment payment = paymentRepository.lockById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", paymentId.toString()));
        if (!"succeeded".equals(payment.getStatus())) {
            throw new BadRequestException("Only a succeeded payment can be refunded (current: " + payment.getStatus() + ")");
        }
        Long jurisdictionId = payment.getJurisdiction() != null ? payment.getJurisdiction().getId() : null;
        // The same lock as a payment's finalization: no renewal can land while this one's time is taken back.
        transactionLocks.lock("entitlement:" + payment.getUserId() + ":" + jurisdictionId);

        Instant now = Instant.now();
        List<String> notes = new ArrayList<>();
        AdminRefundResponse.AdminRefundResponseBuilder out = AdminRefundResponse.builder();
        undoAccess(payment, jurisdictionId, now, notes, out);
        String action = out.build().getAccessAction();
        if ("ended".equals(action) || "shortened".equals(action)) {
            notes.add("The app can keep premium offline until its current offline pass runs out; it is not renewed past the new end.");
        }

        ReferralService.RefundCommission rc = referralService.onPaymentRefunded(payment, reason);
        out.commissionAction(rc.action()).commissionMinor(rc.commissionMinor()).partnerCode(rc.partnerCode());
        if ("already_paid".equals(rc.action())) {
            notes.add("Partner " + rc.partnerCode() + " was already paid " + birr(rc.commissionMinor())
                    + " birr commission for this payment. Recover it from them by hand if that is right.");
        }

        // The receipt must never give access again. A transfer approved before receipts were recorded on
        // approval holds none yet: record it now, or it would look unused once the payment is no longer succeeded.
        if (payment.getProviderTransactionId() == null && "MANUAL_TRANSFER".equals(payment.getPaymentChannel())) {
            String receipt = receiptGuard.receiptOf(payment);
            if (receipt != null && !receiptGuard.claimIfFree(payment, receipt)) {
                notes.add("Receipt " + receipt + " is also linked to another payment; check that one too.");
            }
        }

        payment.setStatus("refunded");
        payment.setRefundedAt(now);
        payment.setRefundedBy(adminUserId);
        payment.setRefundReason(reason.trim());
        payment.setRefundReference(refundReference == null || refundReference.isBlank() ? null : refundReference.trim());
        payment = paymentRepository.save(payment);
        log.info("Admin {} refunded payment {} ({})", adminUserId, payment.getId(), payment.getPaymentReference());

        return out.payment(adminPaymentVerificationService.toAdminPaymentListResponse(payment)).notes(notes).build();
    }

    private void undoAccess(Payment payment, Long jurisdictionId, Instant now, List<String> notes,
                            AdminRefundResponse.AdminRefundResponseBuilder out) {
        Entitlement e = payment.getEntitlement() == null ? null
                : entitlementRepository.findById(payment.getEntitlement().getId()).orElse(null);
        if (e == null) {
            out.accessAction("none");
            notes.add("This payment was not linked to any access; nothing to take back.");
            return;
        }
        if (e.getDeletedAt() != null || !"active".equals(e.getStatus())) {
            out.accessAction("already_ended");
            return;
        }
        List<Payment> others = paymentRepository.findByEntitlement_IdAndStatus(e.getId(), "succeeded").stream()
                .filter(p -> !p.getId().equals(payment.getId()))
                .toList();
        boolean entitlementLifetime = "lifetime".equalsIgnoreCase(e.getPurchaseType()) || e.getExpiresAt() == null;

        if (entitlementLifetime) {
            if (!isLifetime(payment)) {
                // Bought while a lifetime was already held: it was linked to it and added nothing.
                out.accessAction("unchanged");
                notes.add("The learner already had lifetime access when this was paid; it is kept.");
                return;
            }
            boolean paidByAnother = others.stream().anyMatch(PaymentRefundService::isLifetime);
            boolean existedBefore = e.getCreatedAt() != null && payment.getPaidAt() != null
                    && e.getCreatedAt().isBefore(payment.getPaidAt().minus(SAME_MOMENT));
            if (paidByAnother || existedBefore) {
                out.accessAction("unchanged");
                notes.add("The lifetime access came from another payment or was given by hand; it is kept.");
                return;
            }
            end(e, now);
            out.accessAction("ended");
            restoreReplaced(e, payment, jurisdictionId, now, notes, out);
            return;
        }
        if (isLifetime(payment)) {
            out.accessAction("unchanged");
            notes.add("This lifetime payment is linked to a time-limited access; check the learner's access by hand.");
            return;
        }

        // Replay the payments of this entitlement as they were applied. If that gives today's end date, the
        // dates were not changed by hand and replaying without this payment gives the exact new dates.
        Instant oldEnd = e.getExpiresAt();
        List<Payment> all = new ArrayList<>(others);
        all.add(payment);
        Period withIt = replay(all);
        Period without = replay(others);
        if (withIt != null && close(withIt.end(), e.getExpiresAt())) {
            if (without == null) {
                end(e, now);
                out.accessAction("ended");
                return;
            }
            e.setCurrentPeriodStart(without.start());
            e.setCurrentPeriodEnd(without.end());
            e.setExpiresAt(without.end());
        } else {
            Instant newEnd = minusPeriod(e.getExpiresAt(), payment.getDurationMonthsSnapshot(), payment.getDurationDaysSnapshot());
            e.setExpiresAt(newEnd);
            e.setCurrentPeriodEnd(newEnd);
            if (e.getCurrentPeriodStart() != null && e.getCurrentPeriodStart().isAfter(newEnd)) {
                e.setCurrentPeriodStart(minusPeriod(e.getCurrentPeriodStart(),
                        payment.getDurationMonthsSnapshot(), payment.getDurationDaysSnapshot()));
            }
            notes.add("This learner's access dates had been changed by hand, so the package length was taken off the "
                    + "end date. Check the access under Users.");
        }
        entitlementRepository.save(e);
        boolean left = e.getExpiresAt().isAfter(now);
        if (close(oldEnd, e.getExpiresAt())) {
            out.accessAction("unchanged").accessUntil(left ? e.getExpiresAt() : null);
            notes.add("This payment's time had already run out before the learner's later payment; their access is unchanged.");
            return;
        }
        out.accessAction(left ? "shortened" : "ended").accessUntil(left ? e.getExpiresAt() : null);
        if (left) notes.add("Access paid by the learner's other payments continues until " + e.getExpiresAt() + ".");
    }

    /** A lifetime bought over a running subscription closed that subscription; give its time back. */
    private void restoreReplaced(Entitlement lifetime, Payment payment, Long jurisdictionId, Instant now,
                                 List<String> notes, AdminRefundResponse.AdminRefundResponseBuilder out) {
        if (jurisdictionId == null || lifetime.getCreatedAt() == null) return;
        entitlementRepository.findByUserIdAndJurisdiction_IdAndDeletedAtIsNull(payment.getUserId(), jurisdictionId).stream()
                .filter(x -> !x.getId().equals(lifetime.getId()))
                .filter(x -> "expired".equals(x.getStatus()))
                .filter(x -> x.getExpiresAt() != null && x.getExpiresAt().isAfter(now))
                .filter(x -> x.getUpdatedAt() != null
                        && Duration.between(x.getUpdatedAt(), lifetime.getCreatedAt()).abs().compareTo(SAME_MOMENT) <= 0)
                .max(Comparator.comparing(Entitlement::getExpiresAt))
                .ifPresent(old -> {
                    old.setStatus("active");
                    entitlementRepository.save(old);
                    out.restoredEntitlementId(old.getId()).restoredUntil(old.getExpiresAt()).accessUntil(old.getExpiresAt());
                    notes.add("The subscription this lifetime replaced was given back; it runs until " + old.getExpiresAt() + ".");
                });
    }

    /** Ends an entitlement now. Written at once: the one-active-access index must be free for a restore. */
    private void end(Entitlement e, Instant now) {
        e.setStatus("canceled");
        e.setCanceledAt(now);
        if (e.getExpiresAt() == null || e.getExpiresAt().isAfter(now)) e.setExpiresAt(now);
        if (e.getCurrentPeriodEnd() == null || e.getCurrentPeriodEnd().isAfter(now)) e.setCurrentPeriodEnd(now);
        entitlementRepository.saveAndFlush(e);
    }

    record Period(Instant start, Instant end) { }

    /** The last period after applying the time-limited payments in the order they were paid; null if none. */
    static Period replay(List<Payment> payments) {
        Period last = null;
        List<Payment> sorted = payments.stream()
                .filter(p -> !isLifetime(p) && p.getPaidAt() != null)
                .sorted(Comparator.comparing(Payment::getPaidAt))
                .toList();
        for (Payment p : sorted) {
            Instant start = last != null && last.end().isAfter(p.getPaidAt()) ? last.end() : p.getPaidAt();
            last = new Period(start, PaymentFinalizationService.periodEnd(start,
                    p.getDurationMonthsSnapshot(), p.getDurationDaysSnapshot()));
        }
        return last;
    }

    static boolean isLifetime(Payment p) {
        return "LIFETIME".equals(p.getSubscriptionPeriodSnapshot())
                || (p.getDurationMonthsSnapshot() == null && p.getDurationDaysSnapshot() == null);
    }

    static Instant minusPeriod(Instant t, Short months, Short days) {
        return days != null ? t.minus(Duration.ofDays(days))
                : t.atZone(ZoneOffset.UTC).minusMonths(months).toInstant();
    }

    private static boolean close(Instant a, Instant b) {
        return a != null && b != null && Duration.between(a, b).abs().compareTo(TOLERANCE) <= 0;
    }

    private static String birr(Long minor) {
        return minor == null ? "0" : BigDecimal.valueOf(minor, 2).stripTrailingZeros().toPlainString();
    }
}
