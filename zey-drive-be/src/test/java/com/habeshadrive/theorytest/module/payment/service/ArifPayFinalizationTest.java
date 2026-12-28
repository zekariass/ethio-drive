package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.ArifPayProperties;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentProvider;
import com.habeshadrive.theorytest.module.payment.domain.SaleType;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.gateway.ArifPayGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayPaymentStatus;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ArifPayFinalizationTest {

    @Mock PaymentRepository paymentRepo;
    @Mock PaymentVerificationRepository verificationRepo;
    @Mock EntitlementRepository entitlementRepo;

    PaymentFinalizationService svc;
    com.habeshadrive.theorytest.module.referral.service.ReferralService referral;
    Payment payment;
    SubscriptionPackage pkg;
    static final UUID USER = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        var locks = org.mockito.Mockito.mock(com.habeshadrive.theorytest.common.util.TransactionLocks.class);
        BillingProperties props = new BillingProperties();
        svc = new PaymentFinalizationService(paymentRepo, verificationRepo, entitlementRepo, props, locks,
                new ReceiptGuard(paymentRepo, verificationRepo, locks, org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class)),
                new BillingSettings(org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class), props),
                referral = org.mockito.Mockito.mock(com.habeshadrive.theorytest.module.referral.service.ReferralService.class));
        pkg = SubscriptionPackage.builder().id(2L).code("6_MONTH").period("6_MONTH").durationMonths((short) 6)
                .amountMinor(60000).currency("ETB").isActive(true).jurisdictionId(1L).build();
        payment = Payment.builder().id(50L).userId(USER).paymentReference("PAY-X").paymentChannel("ONLINE_PAYMENT")
                .checkoutMethod("ARIFPAY_CHECKOUT").amountMinor(60000L).currency("ETB").status("pending")
                .subscriptionPackage(pkg).subscriptionPeriodSnapshot("6_MONTH").durationMonthsSnapshot((short) 6)
                .paymentMethodRef(PaymentMethod.builder().id(9L).code("ARIFPAY").providerCode("ARIFPAY").build())
                .gatewayReference("S-1").build();
        lenient().when(paymentRepo.lockById(50L)).thenReturn(Optional.of(payment));
        lenient().when(paymentRepo.save(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(entitlementRepo.save(any())).thenAnswer(i -> {
            Entitlement e = i.getArgument(0);
            if (e.getId() == null) e.setId(77L);
            return e;
        });
    }

    private static GatewayPaymentStatus st(String status, Long amount) {
        return GatewayPaymentStatus.builder().status(status).rawStatus(status.toUpperCase())
                .providerTransactionId("TX-1").amountMinor(amount).build();
    }

    @Test
    void successCreatesArifPayEntitlementOnce() {
        FinalizationResult r = svc.applyOnlineGatewayResult(50L, st("succeeded", 60000L), PaymentProvider.ARIFPAY);
        assertThat(r.isSucceeded()).isTrue();
        assertThat(payment.getStatus()).isEqualTo("succeeded");
        assertThat(payment.getProviderTransactionId()).isEqualTo("TX-1");
        ArgumentCaptor<Entitlement> cap = ArgumentCaptor.forClass(Entitlement.class);
        verify(entitlementRepo).save(cap.capture());
        assertThat(cap.getValue().getProvider()).isEqualTo(PaymentProvider.ARIFPAY);
        assertThat(cap.getValue().getExpiresAt()).isAfter(Instant.now().plus(Duration.ofDays(150)));

        // idempotent: a second confirmation (webhook + poll) does nothing
        FinalizationResult again = svc.applyOnlineGatewayResult(50L, st("succeeded", 60000L), PaymentProvider.ARIFPAY);
        assertThat(again.isAlreadyApplied()).isTrue();
        verify(entitlementRepo, times(1)).save(any());
        // the referral commission hook runs once, on the success that granted access
        verify(referral, times(1)).onPaymentSucceeded(payment);
    }

    @Test
    void dayPackageGivesExactlyThatManyDays() {
        pkg.setPeriod("7_DAY");
        pkg.setDurationMonths(null);
        pkg.setDurationDays((short) 7);
        payment.setSubscriptionPeriodSnapshot("7_DAY");
        payment.setDurationMonthsSnapshot(null);
        payment.setDurationDaysSnapshot((short) 7);
        Instant before = Instant.now();
        assertThat(svc.applyOnlineGatewayResult(50L, st("succeeded", 60000L), PaymentProvider.ARIFPAY).isSucceeded()).isTrue();
        ArgumentCaptor<Entitlement> cap = ArgumentCaptor.forClass(Entitlement.class);
        verify(entitlementRepo).save(cap.capture());
        assertThat(cap.getValue().getPurchaseType()).isEqualTo("subscription");
        assertThat(cap.getValue().getBillingPeriod()).isEqualTo("7_DAY");
        assertThat(cap.getValue().getExpiresAt()).isBetween(before.plus(Duration.ofDays(7)), Instant.now().plus(Duration.ofDays(7)));
    }

    @Test
    void dayPackageRenewalExtendsFromTheCurrentExpiry() {
        payment.setSubscriptionPeriodSnapshot("1_DAY");
        payment.setDurationMonthsSnapshot(null);
        payment.setDurationDaysSnapshot((short) 1);
        Instant currentEnd = Instant.now().plus(Duration.ofHours(5));
        Entitlement current = Entitlement.builder().id(6L).userId(USER).purchaseType("subscription").status("active")
                .startsAt(Instant.now().minus(Duration.ofDays(1))).expiresAt(currentEnd).build();
        payment.setJurisdiction(new com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction());
        payment.getJurisdiction().setId(1L);
        when(entitlementRepo.findActiveEntitlementIgnoringExpiration(USER, 1L)).thenReturn(Optional.of(current));
        svc.applyOnlineGatewayResult(50L, st("succeeded", 60000L), PaymentProvider.ARIFPAY);
        assertThat(current.getExpiresAt()).isEqualTo(currentEnd.plus(Duration.ofDays(1)));
    }

    @Test
    void periodEndUsesDaysOrCalendarMonths() {
        Instant jan31 = Instant.parse("2027-01-31T10:00:00Z");
        assertThat(PaymentFinalizationService.periodEnd(jan31, null, (short) 1)).isEqualTo(Instant.parse("2027-02-01T10:00:00Z"));
        assertThat(PaymentFinalizationService.periodEnd(jan31, (short) 1, null)).isEqualTo(Instant.parse("2027-02-28T10:00:00Z"));
    }

    @Test
    void moreThanThePriceIsAcceptedAndRecorded() {
        assertThat(svc.applyOnlineGatewayResult(50L, st("succeeded", 61000L), PaymentProvider.ARIFPAY).isSucceeded()).isTrue();
        assertThat(payment.getReceivedAmountMinor()).isEqualTo(61000L);
        verify(entitlementRepo).save(any());
    }

    @Test
    void lessThanThePriceGoesToReview() {
        FinalizationResult r = svc.applyOnlineGatewayResult(50L, st("succeeded", 100L), PaymentProvider.ARIFPAY);
        assertThat(r.getOutcome()).isEqualTo(FinalizationResult.Outcome.REVIEW_REQUIRED);
        assertThat(payment.getStatus()).isEqualTo("review_required");
        verify(entitlementRepo, never()).save(any());
    }

    @Test
    void lateSuccessAfterLocalExpiryStillGrants() {
        payment.setStatus("expired");
        assertThat(svc.applyOnlineGatewayResult(50L, st("succeeded", null), PaymentProvider.ARIFPAY).isSucceeded()).isTrue();
    }

    @Test
    void failedAndExpiredOnlyCloseOpenPayments() {
        assertThat(svc.applyOnlineGatewayResult(50L, st("failed", null), PaymentProvider.ARIFPAY).getOutcome())
                .isEqualTo(FinalizationResult.Outcome.FAILED);
        assertThat(payment.getStatus()).isEqualTo("failed");
        payment.setStatus("pending");
        svc.applyOnlineGatewayResult(50L, st("expired", null), PaymentProvider.ARIFPAY);
        assertThat(payment.getStatus()).isEqualTo("expired");
        payment.setStatus("pending");
        assertThat(svc.applyOnlineGatewayResult(50L, st("pending", null), PaymentProvider.ARIFPAY).getOutcome())
                .isEqualTo(FinalizationResult.Outcome.PENDING);
        assertThat(payment.getStatus()).isEqualTo("pending");
        assertThat(payment.getLastGatewayCheckAt()).isNotNull();
    }

    @Test
    void lifetimeIsNeverShortenedByALaterPurchase() {
        Entitlement lifetime = Entitlement.builder().id(5L).userId(USER).purchaseType("lifetime").status("active")
                .startsAt(Instant.now().minus(Duration.ofDays(10))).expiresAt(null).build();
        payment.setJurisdiction(new com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction());
        payment.getJurisdiction().setId(1L);
        when(entitlementRepo.findActiveEntitlementIgnoringExpiration(USER, 1L)).thenReturn(Optional.of(lifetime));
        svc.applyOnlineGatewayResult(50L, st("succeeded", 60000L), PaymentProvider.ARIFPAY);
        assertThat(payment.getEntitlement()).isSameAs(lifetime);
        assertThat(lifetime.getExpiresAt()).isNull();
        verify(entitlementRepo, never()).save(any());
    }

    @Test
    void salePriceRules() {
        Instant now = Instant.now();
        assertThat(pkg.activeSalePriceMinor(now)).isNull();
        assertThat(pkg.effectivePriceMinor(now)).isEqualTo(60000);
        pkg.setSalePriceMinor(45000);
        assertThat(pkg.effectivePriceMinor(now)).isEqualTo(45000);
        pkg.setSaleExpireAt(now.minusSeconds(1));
        assertThat(pkg.effectivePriceMinor(now)).isEqualTo(60000);
        pkg.setSaleExpireAt(null);
        pkg.setSalePriceMinor(null);
        pkg.setSaleType(SaleType.PERCENTAGE);
        pkg.setSaleValue(new BigDecimal("25"));
        assertThat(pkg.effectivePriceMinor(now)).isEqualTo(45000);
        pkg.setSaleType(SaleType.FIXED);
        pkg.setSaleValue(new BigDecimal("100.50"));
        assertThat(pkg.effectivePriceMinor(now)).isEqualTo(60000 - 10050);
        pkg.setSalePriceMinor(70000); // not a discount: ignored
        assertThat(pkg.activeSalePriceMinor(now)).isNull();
    }

    @Test
    void reconciliationExpiresAfterGraceAndChecksHourlyAfterFastPhase() {
        ArifPayProperties props = new ArifPayProperties();
        ArifPayPaymentService arif = mock(ArifPayPaymentService.class);
        PaymentFinalizationService fin = mock(PaymentFinalizationService.class);
        ArifPayGatewayAdapter adapter = mock(ArifPayGatewayAdapter.class);
        ArifPayReconciliationScheduler sched = new ArifPayReconciliationScheduler(paymentRepo, arif, fin, adapter, props);
        Instant now = Instant.now();

        // fast phase: always checked
        payment.setCreatedAt(now.minus(Duration.ofMinutes(5)));
        payment.setPaymentExpiresAt(now.plus(Duration.ofHours(3)));
        payment.setLastGatewayCheckAt(now.minus(Duration.ofMinutes(2)));
        when(arif.refresh(any(), eq(false))).thenReturn(FinalizationResult.pending());
        assertThat(sched.reconcileOne(payment, now)).isTrue();

        // slow phase, checked 10 min ago: skipped
        payment.setCreatedAt(now.minus(Duration.ofMinutes(45)));
        payment.setLastGatewayCheckAt(now.minus(Duration.ofMinutes(10)));
        assertThat(sched.reconcileOne(payment, now)).isFalse();
        // slow phase, checked 61 min ago: checked
        payment.setLastGatewayCheckAt(now.minus(Duration.ofMinutes(61)));
        assertThat(sched.reconcileOne(payment, now)).isTrue();

        // past expiry + grace and still pending: expired
        payment.setPaymentExpiresAt(now.minus(Duration.ofMinutes(props.getExpiryGraceMinutes() + 1)));
        assertThat(sched.reconcileOne(payment, now)).isTrue();
        verify(fin).expireOpenOnlinePayment(50L, "gateway_session_expired");
    }
}
