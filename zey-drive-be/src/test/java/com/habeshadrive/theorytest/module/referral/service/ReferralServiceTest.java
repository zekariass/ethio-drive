package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.SaleType;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.referral.domain.ReferralCommission;
import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import com.habeshadrive.theorytest.module.referral.repository.ReferralCommissionRepository;
import com.habeshadrive.theorytest.module.referral.repository.ReferralPartnerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReferralServiceTest {

    @Mock ReferralPartnerRepository partners;
    @Mock ReferralCommissionRepository commissions;
    @Mock PaymentRepository payments;
    @Mock JdbcTemplate jdbc;

    ReferralService svc;
    ReferralPartner partner;
    SubscriptionPackage pkg;
    static final UUID LEARNER = UUID.randomUUID();
    static final UUID PARTNER_USER = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        svc = new ReferralService(partners, commissions, payments, jdbc);
        partner = ReferralPartner.builder().id(5L).userId(PARTNER_USER).code("ABEBE123").displayName("Abebe")
                .status(ReferralPartner.APPROVED)
                .commissionPercent(new BigDecimal("12.50")).discountPercent(new BigDecimal("15")).build();
        pkg = SubscriptionPackage.builder().id(2L).code("6_MONTH").amountMinor(59900).currency("ETB")
                .isActive(true).jurisdictionId(1L).build();
        lenient().when(partners.findByCode("ABEBE123")).thenReturn(Optional.of(partner));
    }

    // ---------- codes and prices ----------

    @Test
    void normaliseCodeKeepsCapitalsAndDigits() {
        assertThat(ReferralService.normaliseCode(" abebe-123 ")).isEqualTo("ABEBE123");
        assertThat(ReferralService.normaliseCode("  ")).isNull();
        assertThat(ReferralService.normaliseCode(null)).isNull();
        assertThat(ReferralService.normaliseCode("አበበ")).isNull();
    }

    @Test
    void discountRoundsDownToWholeBirr() {
        // 599 birr less 15% = 509.15 -> 509
        assertThat(ReferralService.discountedPrice(59900, new BigDecimal("15"))).isEqualTo(50900);
        assertThat(ReferralService.discountedPrice(60000, new BigDecimal("10"))).isEqualTo(54000);
        assertThat(ReferralService.discountedPrice(60000, BigDecimal.ZERO)).isEqualTo(60000);
        assertThat(ReferralService.discountedPrice(60000, null)).isEqualTo(60000);
        // 50 santim prices still floor to the birr
        assertThat(ReferralService.discountedPrice(10050, new BigDecimal("0"))).isEqualTo(10050);
        assertThat(ReferralService.discountedPrice(10050, new BigDecimal("1"))).isEqualTo(9900);
    }

    @Test
    void commissionRoundsDownToTheSantim() {
        assertThat(ReferralService.commissionMinor(50900, new BigDecimal("12.50"))).isEqualTo(6362);
        assertThat(ReferralService.commissionMinor(50900, BigDecimal.ZERO)).isZero();
        assertThat(ReferralService.commissionMinor(100, new BigDecimal("100"))).isEqualTo(100);
    }

    @Test
    void noCodeMeansTodaysPrice() {
        var q = svc.quote(LEARNER, pkg, "  ", Instant.now());
        assertThat(q.referred()).isFalse();
        assertThat(q.payableMinor()).isEqualTo(59900);
        verifyNoInteractions(partners);
    }

    @Test
    void validCodeGivesTheDiscount() {
        var q = svc.quote(LEARNER, pkg, "abebe123", Instant.now());
        assertThat(q.referred()).isTrue();
        assertThat(q.code()).isEqualTo("ABEBE123");
        assertThat(q.listMinor()).isEqualTo(59900);
        assertThat(q.payableMinor()).isEqualTo(50900);
        assertThat(q.discountMinor()).isEqualTo(9000);
    }

    @Test
    void discountDoesNotStackWithASaleTheLowerPriceWins() {
        // sale 40% off: 359.40 is below the code's 509 -> the sale price, discount 0 beyond it
        pkg.setSaleType(SaleType.PERCENTAGE);
        pkg.setSaleValue(new BigDecimal("40"));
        var q = svc.quote(LEARNER, pkg, "ABEBE123", Instant.now());
        assertThat(q.payableMinor()).isEqualTo(35940);
        assertThat(q.listMinor()).isEqualTo(35940);
        assertThat(q.discountMinor()).isZero();
        assertThat(q.referred()).isTrue();

        // a small sale (5%): the code's price is lower and is used
        pkg.setSaleValue(new BigDecimal("5"));
        q = svc.quote(LEARNER, pkg, "ABEBE123", Instant.now());
        assertThat(q.listMinor()).isEqualTo(56905);
        assertThat(q.payableMinor()).isEqualTo(50900);
        assertThat(q.discountMinor()).isEqualTo(56905 - 50900);
    }

    @Test
    void unknownCodeIsRefused() {
        assertThatThrownBy(() -> svc.quote(LEARNER, pkg, "NOPE99", Instant.now()))
                .isInstanceOf(ReferralCodeException.class)
                .extracting("reason").isEqualTo(ReferralService.NOT_FOUND);
    }

    @Test
    void onlyApprovedPartnersCodesWork() {
        for (String status : new String[]{ReferralPartner.PENDING, ReferralPartner.SUSPENDED, ReferralPartner.REJECTED}) {
            partner.setStatus(status);
            assertThatThrownBy(() -> svc.quote(LEARNER, pkg, "ABEBE123", Instant.now()))
                    .isInstanceOf(ReferralCodeException.class)
                    .extracting("reason").isEqualTo(ReferralService.NOT_APPROVED);
        }
    }

    @Test
    void aPartnerCannotUseTheirOwnCode() {
        assertThatThrownBy(() -> svc.quote(PARTNER_USER, pkg, "ABEBE123", Instant.now()))
                .isInstanceOf(ReferralCodeException.class)
                .extracting("reason").isEqualTo(ReferralService.OWN_CODE);
    }

    @Test
    void onlyTheFirstPaidPurchase() {
        when(payments.existsByUserIdAndStatus(LEARNER, "succeeded")).thenReturn(true);
        assertThatThrownBy(() -> svc.quote(LEARNER, pkg, "ABEBE123", Instant.now()))
                .isInstanceOf(ReferralCodeException.class)
                .extracting("reason").isEqualTo(ReferralService.NOT_FIRST_PURCHASE);
    }

    @Test
    void applyToFixesThePriceAndTheRateOnThePayment() {
        Payment p = Payment.builder().amountMinor(59900L).build();
        ReferralService.applyTo(p, svc.quote(LEARNER, pkg, "ABEBE123", Instant.now()));
        assertThat(p.getAmountMinor()).isEqualTo(50900L);
        assertThat(p.getReferralPartnerId()).isEqualTo(5L);
        assertThat(p.getReferralCode()).isEqualTo("ABEBE123");
        assertThat(p.getListAmountMinor()).isEqualTo(59900L);
        assertThat(p.getReferralDiscountMinor()).isEqualTo(9000L);
        assertThat(p.getReferralCommissionPercent()).isEqualByComparingTo("12.50");

        Payment plain = Payment.builder().amountMinor(1L).build();
        ReferralService.applyTo(plain, svc.quote(LEARNER, pkg, null, Instant.now()));
        assertThat(plain.getAmountMinor()).isEqualTo(59900L);
        assertThat(plain.getReferralPartnerId()).isNull();
    }

    // ---------- commission on success ----------

    private Payment referredPayment() {
        return Payment.builder().id(70L).userId(LEARNER).amountMinor(50900L)
                .referralPartnerId(5L).referralCode("ABEBE123")
                .referralCommissionPercent(new BigDecimal("12.50")).build();
    }

    private void insertReturns(int rows) {
        lenient().when(jdbc.update(anyString(), any(), any(), any(), any(), any(), any())).thenReturn(rows);
    }

    @Test
    void successRecordsTheCommissionOnTheAmountPaid() {
        when(partners.findById(5L)).thenReturn(Optional.of(partner));
        insertReturns(1);
        svc.onPaymentSucceeded(referredPayment());
        verify(jdbc).update(contains("ON CONFLICT DO NOTHING"), eq(5L), eq(70L), eq(LEARNER), eq(50900L),
                eq(new BigDecimal("12.50")), eq(6362L));
    }

    @Test
    void commissionUsesWhatWasReceivedWhenAnAdminApprovedADifferentAmount() {
        when(partners.findById(5L)).thenReturn(Optional.of(partner));
        insertReturns(1);
        Payment p = referredPayment();
        p.setReceivedAmountMinor(40000L);
        svc.onPaymentSucceeded(p);
        verify(jdbc).update(anyString(), eq(5L), eq(70L), eq(LEARNER), eq(40000L), any(), eq(5000L));
    }

    @Test
    void theRateFixedOnThePaymentWinsOverALaterChange() {
        partner.setCommissionPercent(new BigDecimal("50"));
        when(partners.findById(5L)).thenReturn(Optional.of(partner));
        insertReturns(1);
        svc.onPaymentSucceeded(referredPayment());
        verify(jdbc).update(anyString(), any(), any(), any(), any(), eq(new BigDecimal("12.50")), eq(6362L));
    }

    @Test
    void noPartnerNoCommission() {
        svc.onPaymentSucceeded(Payment.builder().id(1L).userId(LEARNER).amountMinor(100L).build());
        verifyNoInteractions(commissions, jdbc);
    }

    @Test
    void oncePerPayment() {
        when(commissions.findByPaymentId(70L)).thenReturn(Optional.of(new ReferralCommission()));
        svc.onPaymentSucceeded(referredPayment());
        verifyNoInteractions(jdbc);
    }

    @Test
    void oncePerLearner() {
        when(commissions.existsByLearnerUserIdAndStatusNot(LEARNER, ReferralCommission.CANCELLED)).thenReturn(true);
        svc.onPaymentSucceeded(referredPayment());
        verifyNoInteractions(jdbc);
    }

    @Test
    void aPartnerSuspendedSinceTheCheckoutEarnsNothing() {
        partner.setStatus(ReferralPartner.SUSPENDED);
        when(partners.findById(5L)).thenReturn(Optional.of(partner));
        svc.onPaymentSucceeded(referredPayment());
        verifyNoInteractions(jdbc);
    }

    @Test
    void aProblemNeverUndoesThePayment() {
        when(partners.findById(5L)).thenThrow(new IllegalStateException("boom"));
        svc.onPaymentSucceeded(referredPayment()); // no exception
        verifyNoInteractions(jdbc);
    }

    @Test
    void aRaceLostToTheUniqueIndexIsQuiet() {
        when(partners.findById(5L)).thenReturn(Optional.of(partner));
        insertReturns(0);
        svc.onPaymentSucceeded(referredPayment());
        verify(jdbc).update(anyString(), any(), any(), any(), any(), any(), any());
    }

    // ---------- refunds ----------

    private ReferralCommission commission(String status) {
        ReferralCommission c = ReferralCommission.builder().id(3L).partnerId(5L).paymentId(70L).learnerUserId(LEARNER)
                .baseAmountMinor(51000L).commissionPercent(new BigDecimal("20")).commissionMinor(10200L).status(status).build();
        when(commissions.findByPaymentId(70L)).thenReturn(Optional.of(c));
        lenient().when(commissions.lockByIdIn(java.util.List.of(3L))).thenReturn(java.util.List.of(c));
        lenient().when(partners.findById(5L)).thenReturn(Optional.of(partner));
        return c;
    }

    @Test
    void refundCancelsAnOwedCommission() {
        ReferralCommission c = commission(ReferralCommission.OWED);
        var res = svc.onPaymentRefunded(Payment.builder().id(70L).build(), " learner asked ");
        assertThat(res.action()).isEqualTo("cancelled");
        assertThat(res.partnerCode()).isEqualTo("ABEBE123");
        assertThat(c.getStatus()).isEqualTo(ReferralCommission.CANCELLED);
        assertThat(c.getCancelledAt()).isNotNull();
        assertThat(c.getCancelReason()).isEqualTo("Payment refunded: learner asked");
        verify(commissions).save(c);
    }

    @Test
    void refundLeavesAPaidCommissionAndSaysSo() {
        ReferralCommission c = commission(ReferralCommission.PAID);
        var res = svc.onPaymentRefunded(Payment.builder().id(70L).build(), "asked");
        assertThat(res.action()).isEqualTo("already_paid");
        assertThat(res.commissionMinor()).isEqualTo(10200L);
        assertThat(c.getStatus()).isEqualTo(ReferralCommission.PAID);
        verify(commissions, never()).save(any());
    }

    @Test
    void refundWithoutACommissionDoesNothing() {
        when(commissions.findByPaymentId(71L)).thenReturn(Optional.empty());
        assertThat(svc.onPaymentRefunded(Payment.builder().id(71L).build(), "asked").action()).isEqualTo("none");
        verify(commissions, never()).save(any());
    }
}
