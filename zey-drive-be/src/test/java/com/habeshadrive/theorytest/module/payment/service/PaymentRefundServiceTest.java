package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminPaymentListResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.AdminRefundResponse;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.referral.service.ReferralService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentRefundServiceTest {

    @Mock PaymentRepository paymentRepository;
    @Mock EntitlementRepository entitlementRepository;
    @Mock ReferralService referralService;
    @Mock TransactionLocks transactionLocks;
    @Mock AdminPaymentVerificationService adminPayments;
    @Mock ReceiptGuard receiptGuard;
    @InjectMocks PaymentRefundService service;

    private final UUID admin = UUID.randomUUID();
    private final UUID learner = UUID.randomUUID();
    private final Jurisdiction et = Jurisdiction.builder().id(1L).code("ET").build();
    private final Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    private final List<Payment> linked = new ArrayList<>();

    @BeforeEach
    void setUp() {
        lenient().when(paymentRepository.save(any(Payment.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(entitlementRepository.save(any(Entitlement.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(entitlementRepository.saveAndFlush(any(Entitlement.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(adminPayments.toAdminPaymentListResponse(any()))
                .thenAnswer(i -> AdminPaymentListResponse.builder().status(((Payment) i.getArgument(0)).getStatus()).build());
        lenient().when(referralService.onPaymentRefunded(any(), anyString()))
                .thenReturn(new ReferralService.RefundCommission("none", null, null, null));
        lenient().when(paymentRepository.findByEntitlement_IdAndStatus(eq(50L), eq("succeeded")))
                .thenAnswer(i -> linked.stream().filter(p -> "succeeded".equals(p.getStatus())).toList());
    }

    private Payment pay(long id, Instant paidAt, Short days, String period) {
        Payment p = Payment.builder().id(id).paymentReference("ZD-" + id).userId(learner).jurisdiction(et)
                .amountMinor(60000L).currency("ETB").status("succeeded").paidAt(paidAt)
                .subscriptionPeriodSnapshot(period).durationDaysSnapshot(days).build();
        lenient().when(paymentRepository.lockById(id)).thenReturn(Optional.of(p));
        linked.add(p);
        return p;
    }

    private Payment days30(long id, Instant paidAt) {
        return pay(id, paidAt, (short) 30, "30_DAY");
    }

    private Entitlement entitlement(Instant startsAt, Instant periodStart, Instant expiresAt, String type) {
        Entitlement e = Entitlement.builder().id(50L).userId(learner).jurisdiction(et).purchaseType(type)
                .status("active").startsAt(startsAt).currentPeriodStart(periodStart)
                .currentPeriodEnd(expiresAt).expiresAt(expiresAt).createdAt(startsAt).updatedAt(startsAt).build();
        when(entitlementRepository.findById(50L)).thenReturn(Optional.of(e));
        linked.forEach(p -> p.setEntitlement(e));
        return e;
    }

    @Test
    void onlyASucceededPaymentCanBeRefunded() {
        Payment p = days30(7L, now);
        p.setStatus("review_required");
        assertThatThrownBy(() -> service.refund(admin, 7L, "asked", null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("review_required");
        verifyNoInteractions(referralService);
    }

    @Test
    void aReasonIsRequired() {
        assertThatThrownBy(() -> service.refund(admin, 7L, "  ", null)).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(paymentRepository);
    }

    @Test
    void theOnlyPaymentOfAnAccessEndsIt() {
        Instant paid = now.minus(Duration.ofDays(3));
        Payment p = days30(7L, paid);
        Entitlement e = entitlement(paid, paid, paid.plus(Duration.ofDays(30)), "subscription");

        AdminRefundResponse res = service.refund(admin, 7L, " Learner asked ", " TB-REF-1 ");

        assertThat(res.getAccessAction()).isEqualTo("ended");
        assertThat(res.getAccessUntil()).isNull();
        assertThat(e.getStatus()).isEqualTo("canceled");
        assertThat(e.getCanceledAt()).isNotNull();
        assertThat(e.getExpiresAt()).isBeforeOrEqualTo(Instant.now());
        assertThat(p.getStatus()).isEqualTo("refunded");
        assertThat(p.getRefundedBy()).isEqualTo(admin);
        assertThat(p.getRefundReason()).isEqualTo("Learner asked");
        assertThat(p.getRefundReference()).isEqualTo("TB-REF-1");
        assertThat(p.getRefundedAt()).isNotNull();
        assertThat(res.getPayment().getStatus()).isEqualTo("refunded");
        verify(transactionLocks).lock("entitlement:" + learner + ":1");
        verify(referralService).onPaymentRefunded(p, " Learner asked ");
    }

    @Test
    void refundingTheFirstOfTwoChainedPaymentsKeepsOnlyTheSecondOnesTime() {
        Instant t0 = now.minus(Duration.ofDays(10));
        Payment first = days30(7L, t0);
        Payment second = days30(8L, now.minus(Duration.ofDays(5)));   // renewed from t0+30d to t0+60d
        Entitlement e = entitlement(t0, t0.plus(Duration.ofDays(30)), t0.plus(Duration.ofDays(60)), "subscription");

        AdminRefundResponse res = service.refund(admin, 7L, "double payment", null);

        // Without the first one, the second runs from its own payment date.
        Instant expected = second.getPaidAt().plus(Duration.ofDays(30));
        assertThat(res.getAccessAction()).isEqualTo("shortened");
        assertThat(e.getExpiresAt()).isEqualTo(expected);
        assertThat(e.getCurrentPeriodEnd()).isEqualTo(expected);
        assertThat(e.getCurrentPeriodStart()).isEqualTo(second.getPaidAt());
        assertThat(e.getStatus()).isEqualTo("active");
        assertThat(res.getAccessUntil()).isEqualTo(expected);
        assertThat(first.getStatus()).isEqualTo("refunded");
    }

    @Test
    void refundingTheRenewalTakesOffItsPeriod() {
        Instant t0 = now.minus(Duration.ofDays(10));
        days30(7L, t0);
        days30(8L, now.minus(Duration.ofDays(5)));
        Entitlement e = entitlement(t0, t0.plus(Duration.ofDays(30)), t0.plus(Duration.ofDays(60)), "subscription");

        AdminRefundResponse res = service.refund(admin, 8L, "asked", null);

        assertThat(res.getAccessAction()).isEqualTo("shortened");
        assertThat(e.getExpiresAt()).isEqualTo(t0.plus(Duration.ofDays(30)));
        assertThat(e.getCurrentPeriodStart()).isEqualTo(t0);
    }

    @Test
    void aPaymentWhoseTimeRanOutBeforeTheNextOneChangesNothing() {
        Instant old = now.minus(Duration.ofDays(100));
        days30(7L, old);                                           // ended 70 days ago
        Payment later = days30(8L, now.minus(Duration.ofDays(10)));
        Instant end = later.getPaidAt().plus(Duration.ofDays(30));
        Entitlement e = entitlement(old, later.getPaidAt(), end, "subscription");

        AdminRefundResponse res = service.refund(admin, 7L, "late refund", null);

        assertThat(res.getAccessAction()).isEqualTo("unchanged");
        assertThat(e.getExpiresAt()).isEqualTo(end);
        assertThat(res.getNotes()).anyMatch(n -> n.contains("already run out"));
    }

    @Test
    void handEditedDatesFallBackToTakingThePackageLengthOff() {
        Instant paid = now.minus(Duration.ofDays(2));
        days30(7L, paid);
        Instant edited = now.plus(Duration.ofDays(90));            // an admin extended it by hand
        Entitlement e = entitlement(paid, paid, edited, "subscription");

        AdminRefundResponse res = service.refund(admin, 7L, "asked", null);

        assertThat(e.getExpiresAt()).isEqualTo(edited.minus(Duration.ofDays(30)));
        assertThat(res.getAccessAction()).isEqualTo("shortened");
        assertThat(res.getNotes()).anyMatch(n -> n.contains("changed by hand"));
    }

    @Test
    void aMonthPackageBoughtWhileHoldingLifetimeLeavesTheLifetime() {
        Payment month = pay(7L, now.minus(Duration.ofDays(1)), null, "1_MONTH");
        month.setDurationMonthsSnapshot((short) 1);
        Entitlement e = entitlement(now.minus(Duration.ofDays(200)), now.minus(Duration.ofDays(200)), null, "lifetime");

        AdminRefundResponse res = service.refund(admin, 7L, "bought by mistake", null);

        assertThat(res.getAccessAction()).isEqualTo("unchanged");
        assertThat(e.getStatus()).isEqualTo("active");
        assertThat(month.getStatus()).isEqualTo("refunded");
    }

    @Test
    void aLifetimeThatThisPaymentBoughtEndsAndTheReplacedSubscriptionComesBack() {
        Instant paid = now.minus(Duration.ofDays(1));
        pay(7L, paid, null, "LIFETIME");
        Entitlement life = entitlement(paid, paid, null, "lifetime");
        Entitlement old = Entitlement.builder().id(49L).userId(learner).jurisdiction(et).purchaseType("subscription")
                .status("expired").startsAt(now.minus(Duration.ofDays(20)))
                .expiresAt(now.plus(Duration.ofDays(10))).updatedAt(paid).build();
        when(entitlementRepository.findByUserIdAndJurisdiction_IdAndDeletedAtIsNull(learner, 1L))
                .thenReturn(List.of(old, life));

        AdminRefundResponse res = service.refund(admin, 7L, "asked", null);

        assertThat(life.getStatus()).isEqualTo("canceled");
        assertThat(old.getStatus()).isEqualTo("active");
        assertThat(res.getAccessAction()).isEqualTo("ended");
        assertThat(res.getRestoredEntitlementId()).isEqualTo(49L);
        assertThat(res.getAccessUntil()).isEqualTo(old.getExpiresAt());
        // The lifetime is written first so the one-active-access index is free for the restore.
        var order = inOrder(entitlementRepository);
        order.verify(entitlementRepository).saveAndFlush(life);
        order.verify(entitlementRepository).save(old);
    }

    @Test
    void aLifetimeGivenBeforeThePaymentIsKept() {
        Instant paid = now.minus(Duration.ofDays(1));
        pay(7L, paid, null, "LIFETIME");
        Entitlement life = entitlement(now.minus(Duration.ofDays(60)), now.minus(Duration.ofDays(60)), null, "lifetime");

        AdminRefundResponse res = service.refund(admin, 7L, "paid twice", null);

        assertThat(res.getAccessAction()).isEqualTo("unchanged");
        assertThat(life.getStatus()).isEqualTo("active");
    }

    @Test
    void anAlreadyEndedAccessIsLeftAlone() {
        Instant paid = now.minus(Duration.ofDays(3));
        days30(7L, paid);
        Entitlement e = entitlement(paid, paid, paid.plus(Duration.ofDays(30)), "subscription");
        e.setStatus("canceled");

        AdminRefundResponse res = service.refund(admin, 7L, "asked", null);

        assertThat(res.getAccessAction()).isEqualTo("already_ended");
        verify(entitlementRepository, never()).save(any());
    }

    @Test
    void anAlreadyPaidCommissionIsReportedForTheAdmin() {
        Instant paid = now.minus(Duration.ofDays(3));
        days30(7L, paid);
        entitlement(paid, paid, paid.plus(Duration.ofDays(30)), "subscription");
        when(referralService.onPaymentRefunded(any(), anyString()))
                .thenReturn(new ReferralService.RefundCommission("already_paid", 3L, 10250L, "SELAM"));

        AdminRefundResponse res = service.refund(admin, 7L, "asked", null);

        assertThat(res.getCommissionAction()).isEqualTo("already_paid");
        assertThat(res.getPartnerCode()).isEqualTo("SELAM");
        assertThat(res.getNotes()).anyMatch(n -> n.contains("SELAM") && n.contains("102.5 birr"));
    }

    @Test
    void anOldApprovalRecordsItsReceiptSoItCannotBeUsedAgain() {
        Instant paid = now.minus(Duration.ofDays(3));
        Payment p = days30(7L, paid);
        p.setPaymentChannel("MANUAL_TRANSFER");
        entitlement(paid, paid, paid.plus(Duration.ofDays(30)), "subscription");
        when(receiptGuard.receiptOf(p)).thenReturn("FT123");
        when(receiptGuard.claimIfFree(p, "FT123")).thenReturn(true);

        service.refund(admin, 7L, "asked", null);

        verify(receiptGuard).claimIfFree(p, "FT123");
        assertThat(p.getStatus()).isEqualTo("refunded");
    }

    @Test
    void aReceiptAlreadyRecordedIsKept() {
        Instant paid = now.minus(Duration.ofDays(3));
        Payment p = days30(7L, paid);
        p.setPaymentChannel("MANUAL_TRANSFER");
        p.setProviderTransactionId("FT999");
        entitlement(paid, paid, paid.plus(Duration.ofDays(30)), "subscription");

        service.refund(admin, 7L, "asked", null);

        assertThat(p.getProviderTransactionId()).isEqualTo("FT999");
        verifyNoInteractions(receiptGuard);
    }

    @Test
    void replayMatchesHowRenewalsAreApplied() {
        Instant jan31 = Instant.parse("2027-01-31T10:00:00Z");
        Payment a = Payment.builder().id(1L).paidAt(jan31).subscriptionPeriodSnapshot("1_MONTH")
                .durationMonthsSnapshot((short) 1).build();
        Payment b = Payment.builder().id(2L).paidAt(jan31.plus(Duration.ofDays(1))).subscriptionPeriodSnapshot("7_DAY")
                .durationDaysSnapshot((short) 7).build();
        var period = PaymentRefundService.replay(List.of(b, a));
        // Jan 31 + 1 month = Feb 28 (as PaymentFinalizationService does it), then 7 days on top.
        assertThat(period.start()).isEqualTo(Instant.parse("2027-02-28T10:00:00Z"));
        assertThat(period.end()).isEqualTo(Instant.parse("2027-03-07T10:00:00Z"));
        assertThat(PaymentRefundService.replay(List.of())).isNull();
    }
}
