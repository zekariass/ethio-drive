package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.referral.domain.ReferralCommission;
import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import com.habeshadrive.theorytest.module.referral.repository.ReferralCommissionRepository;
import com.habeshadrive.theorytest.module.referral.repository.ReferralPartnerRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Referral codes at checkout and the commission when a referred payment succeeds.
 * <ul>
 *   <li>A code works only for an approved partner, never for the partner's own account, and only on the
 *       learner's first paid purchase.</li>
 *   <li>The learner pays the lower of the current price (sale included) and the list price less the
 *       partner's discount, rounded down to whole birr. Discounts do not stack with a sale.</li>
 *   <li>The price is fixed on the payment when it starts, so the receipt check compares against it.</li>
 *   <li>When the payment succeeds (any route), the partner earns their rate of what was actually received,
 *       once per payment and once per learner, if they are still approved.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReferralService {

    public static final String NOT_FOUND = "NOT_FOUND";
    public static final String NOT_APPROVED = "NOT_APPROVED";
    public static final String OWN_CODE = "OWN_CODE";
    public static final String NOT_FIRST_PURCHASE = "NOT_FIRST_PURCHASE";

    private final ReferralPartnerRepository partnerRepository;
    private final ReferralCommissionRepository commissionRepository;
    private final PaymentRepository paymentRepository;
    private final JdbcTemplate jdbcTemplate;

    /** A code as stored: capitals and digits only; null when blank. */
    public static String normaliseCode(String code) {
        if (code == null) return null;
        String c = code.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        return c.isEmpty() ? null : c;
    }

    /** Whether {@code code} can be used by {@code userId} now: the partner, or why not. */
    public record Check(ReferralPartner partner, String reason) {
        public boolean valid() { return partner != null && reason == null; }
    }

    @Transactional(readOnly = true)
    public Check check(UUID userId, String rawCode) {
        String code = normaliseCode(rawCode);
        if (code == null) return new Check(null, NOT_FOUND);
        Optional<ReferralPartner> p = partnerRepository.findByCode(code);
        if (p.isEmpty()) return new Check(null, NOT_FOUND);
        ReferralPartner partner = p.get();
        if (!partner.isApproved()) return new Check(partner, NOT_APPROVED);
        if (userId != null && userId.equals(partner.getUserId())) return new Check(partner, OWN_CODE);
        if (userId != null && paymentRepository.existsByUserIdAndStatus(userId, "succeeded")) {
            return new Check(partner, NOT_FIRST_PURCHASE);
        }
        return new Check(partner, null);
    }

    /** The price a learner pays for {@code pkg} with (or without) a code. */
    public record Quote(long listMinor, long payableMinor, long discountMinor, ReferralPartner partner, String code) {
        public boolean referred() { return partner != null; }
    }

    /**
     * Without a code: today's price. With one: refuses (400) when it cannot be used, so nobody pays a wrong amount.
     * The refusal must not mark the caller's transaction rollback-only (a caller may catch it and go on).
     */
    @Transactional(readOnly = true, noRollbackFor = ReferralCodeException.class)
    public Quote quote(UUID userId, SubscriptionPackage pkg, String rawCode, Instant now) {
        long current = pkg.effectivePriceMinor(now);
        if (normaliseCode(rawCode) == null) return new Quote(current, current, 0, null, null);
        Check c = check(userId, rawCode);
        if (!c.valid()) {
            throw new ReferralCodeException(c.reason());
        }
        long payable = Math.min(current, discountedPrice(pkg.getAmountMinor(), c.partner().getDiscountPercent()));
        return new Quote(current, payable, current - payable, c.partner(), c.partner().getCode());
    }

    /** List price less {@code percent}, rounded down to whole birr (100 santim). */
    static long discountedPrice(long listMinor, BigDecimal percent) {
        if (percent == null || percent.signum() <= 0) return listMinor;
        BigDecimal off = BigDecimal.valueOf(listMinor).multiply(percent).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
        long price = listMinor - off.longValue();
        return Math.max(0, (price / 100) * 100);
    }

    /** Copies a quote onto a new payment (amount and referral fields). */
    public static void applyTo(Payment payment, Quote quote) {
        payment.setAmountMinor(quote.payableMinor());
        if (!quote.referred()) return;
        payment.setReferralPartnerId(quote.partner().getId());
        payment.setReferralCode(quote.code());
        payment.setListAmountMinor(quote.listMinor());
        payment.setReferralDiscountMinor(quote.discountMinor());
        payment.setReferralCommissionPercent(quote.partner().getCommissionPercent());
    }

    /**
     * Records the partner's commission for a payment that just succeeded. Runs in the payment's transaction,
     * after the user's entitlement lock, so two payments of one learner cannot both earn one. Never throws:
     * a problem here must not undo the learner's access.
     */
    @Transactional
    public void onPaymentSucceeded(Payment payment) {
        if (payment.getReferralPartnerId() == null) return;
        try {
            if (commissionRepository.findByPaymentId(payment.getId()).isPresent()) return;
            if (commissionRepository.existsByLearnerUserIdAndStatusNot(payment.getUserId(), ReferralCommission.CANCELLED)) {
                log.info("Payment {}: learner {} already earned a partner a commission; none for partner {}",
                        payment.getId(), payment.getUserId(), payment.getReferralPartnerId());
                return;
            }
            ReferralPartner partner = partnerRepository.findById(payment.getReferralPartnerId()).orElse(null);
            if (partner == null || !partner.isApproved()) {
                log.info("Payment {}: partner {} is not approved now; no commission", payment.getId(), payment.getReferralPartnerId());
                return;
            }
            long base = payment.getReceivedAmountMinor() != null ? payment.getReceivedAmountMinor() : payment.getAmountMinor();
            BigDecimal rate = payment.getReferralCommissionPercent() != null
                    ? payment.getReferralCommissionPercent() : partner.getCommissionPercent();
            long commission = commissionMinor(base, rate);
            // ON CONFLICT: a clash with the one-per-payment or one-per-learner index must not abort the
            // payment's transaction (Postgres would refuse every later statement in it).
            int rows = jdbcTemplate.update("""
                    INSERT INTO referral_commissions (partner_id, payment_id, learner_user_id, base_amount_minor,
                                                      commission_percent, commission_minor, status)
                    VALUES (?, ?, ?, ?, ?, ?, 'owed')
                    ON CONFLICT DO NOTHING""",
                    partner.getId(), payment.getId(), payment.getUserId(), base, rate, commission);
            if (rows == 0) return;
            log.info("Payment {}: commission {} santim owed to partner {} ({})", payment.getId(), commission,
                    partner.getId(), partner.getCode());
        } catch (RuntimeException e) {
            log.error("Payment {}: could not record the referral commission: {}", payment.getId(), e.getMessage(), e);
        }
    }

    /** What a refund did to the payment's commission. action: none | cancelled | already_paid | already_cancelled. */
    public record RefundCommission(String action, Long commissionId, Long commissionMinor, String partnerCode) {
        static final RefundCommission NONE = new RefundCommission("none", null, null, null);
    }

    /**
     * A refunded payment earns no commission: an owed one is cancelled (which also lets the learner use a
     * code again on a later first purchase). A paid one is left as it is: the money already went out, so
     * the admin settles it with the partner by hand.
     */
    @Transactional
    public RefundCommission onPaymentRefunded(Payment payment, String reason) {
        ReferralCommission found = commissionRepository.findByPaymentId(payment.getId()).orElse(null);
        if (found == null) return RefundCommission.NONE;
        ReferralCommission c = commissionRepository.lockByIdIn(java.util.List.of(found.getId())).get(0);
        String code = partnerRepository.findById(c.getPartnerId()).map(ReferralPartner::getCode).orElse(null);
        if (ReferralCommission.PAID.equals(c.getStatus())) {
            log.warn("Payment {} refunded but its commission {} was already paid to partner {}", payment.getId(), c.getId(), code);
            return new RefundCommission("already_paid", c.getId(), c.getCommissionMinor(), code);
        }
        if (ReferralCommission.CANCELLED.equals(c.getStatus())) {
            return new RefundCommission("already_cancelled", c.getId(), c.getCommissionMinor(), code);
        }
        c.setStatus(ReferralCommission.CANCELLED);
        c.setCancelledAt(Instant.now());
        String why = "Payment refunded" + (reason == null || reason.isBlank() ? "" : ": " + reason.trim());
        c.setCancelReason(why.length() > 500 ? why.substring(0, 500) : why);
        commissionRepository.save(c);
        log.info("Payment {} refunded: commission {} of partner {} cancelled", payment.getId(), c.getId(), code);
        return new RefundCommission("cancelled", c.getId(), c.getCommissionMinor(), code);
    }

    /** {@code rate}% of {@code baseMinor}, rounded down to the santim. */
    static long commissionMinor(long baseMinor, BigDecimal rate) {
        if (rate == null || rate.signum() <= 0) return 0;
        return BigDecimal.valueOf(baseMinor).multiply(rate).divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN).longValue();
    }
}
