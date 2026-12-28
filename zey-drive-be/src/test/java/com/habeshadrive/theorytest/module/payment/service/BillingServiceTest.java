package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.api.BillingWebhookController;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.domain.WebhookEvent;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateManualPaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitManualVerificationRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.VerificationSubmissionResponse;
import com.habeshadrive.theorytest.module.payment.gateway.ConfirmationHistory;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.SettlementAccountMatch;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import com.habeshadrive.theorytest.module.payment.repository.WebhookEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillingServiceTest {

    @Mock PaymentFinalizationService finalizationService;
    @Mock PaymentVerificationRepository verificationRepo;
    @Mock PaymentRepository paymentRepo;
    @Mock WebhookEventRepository webhookEventRepo;
    @Mock VerifyEtAdapter verifyEtAdapter;
    @Mock BillingProperties billingProperties;
    @Mock VerifyEtProperties verifyEtProperties;

    private PaymentFinalizationService realFinalizationService;

    private static final UUID USER_ID = UUID.randomUUID();
    private static final long AMOUNT_MINOR = 10000L;
    private static final String BANK_CODE = "cbe";
    private static final String PAYMENT_REF = "PAY-TEST-001";

    private Payment basePayment;
    private PaymentVerification baseVerification;

    @BeforeEach
    void setUp() {
        PaymentMethod method = PaymentMethod.builder()
                .id(1L).code("CBE").displayName("CBE").paymentChannel("MANUAL_TRANSFER")
                .providerCode("cbe").isActive(true).jurisdictionId(1L).build();

        SubscriptionPackage pkg = SubscriptionPackage.builder()
                .id(1L).code("ETH_1M").period("1_MONTH").durationMonths((short) 1)
                .amountMinor((int) AMOUNT_MINOR).currency("ETB").isActive(true).jurisdictionId(1L).build();

        basePayment = Payment.builder()
                .id(100L).userId(USER_ID).paymentReference(PAYMENT_REF)
                .paymentChannel("MANUAL_TRANSFER").amountMinor(AMOUNT_MINOR).currency("ETB")
                .status("verification_pending").paymentMethodRef(method).subscriptionPackage(pkg)
                .subscriptionPeriodSnapshot("1_MONTH").durationMonthsSnapshot((short) 1)
                .paymentExpiresAt(Instant.now().plusSeconds(3600))
                .createdAt(Instant.now().minusSeconds(60))
                .build();

        baseVerification = PaymentVerification.builder()
                .id(10L).payment(basePayment).providerCode("verify_et").bankCode(BANK_CODE)
                .providerIdempotencyKey("billing-payment-100-ref-abc123")
                .providerProcessingStatus("submitted")
                .createdAt(Instant.now().minusSeconds(30))
                .build();
    }

    // ---- helpers ----

    private NormalizedVerifyEtResult successResult(boolean settled, BigDecimal amount, boolean matched) {
        return NormalizedVerifyEtResult.builder()
                .processingStatus("completed").status("success").verified(true)
                .bank(BANK_CODE).currency("ETB").amount(amount).settledAmount(amount)
                .transactionNumber("TXN001")
                .providerTransactionAt(Instant.now().minusSeconds(120))
                .settlementAccountMatch(SettlementAccountMatch.builder()
                        .matched(matched).ambiguous(false)
                        .matchConfidence(matched ? "high" : "low")
                        .candidateCount(matched ? 1 : 0).build())
                .confirmationHistory(ConfirmationHistory.builder()
                        .confirmedBefore(false).isFirstConfirmation(true).build())
                .rawPayload(Map.of()).build();
    }

    // ====================================================================
    // PaymentFinalizationService — unit tests
    // ====================================================================

    @Nested
    @DisplayName("applyTerminalVerification")
    class ApplyTerminalVerificationTests {

        @Mock com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository entitlementRepo;

        private PaymentFinalizationService svc;
        private com.habeshadrive.theorytest.common.util.TransactionLocks locks;
        private com.habeshadrive.theorytest.module.referral.service.ReferralService referral;
        private org.springframework.jdbc.core.JdbcTemplate jdbc;

        @BeforeEach
        void init() {
            lenient().when(billingProperties.getMaxTransferAgeHours()).thenReturn(24);
            locks = org.mockito.Mockito.mock(com.habeshadrive.theorytest.common.util.TransactionLocks.class);
            jdbc = org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class);
            svc = new PaymentFinalizationService(
                    paymentRepo, verificationRepo, entitlementRepo, billingProperties, locks,
                    new ReceiptGuard(paymentRepo, verificationRepo, locks, jdbc),
                    new BillingSettings(jdbc, billingProperties),
                    referral = org.mockito.Mockito.mock(com.habeshadrive.theorytest.module.referral.service.ReferralService.class));
        }

        @Test
        @DisplayName("direct 200 response — all gates pass → payment succeeded, entitlement created")
        void directSuccessAllGatesPass() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(entitlementRepo.findActiveEntitlementIgnoringExpiration(any(), any()))
                    .thenReturn(Optional.empty());
            when(entitlementRepo.save(any())).thenAnswer(inv -> {
                var e = inv.getArgument(0, com.habeshadrive.theorytest.module.payment.domain.Entitlement.class);
                e.setId(1L);
                return e;
            });
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult result = successResult(true, new BigDecimal("100.00"), true);

            FinalizationResult fr = svc.applyTerminalVerification(10L, result,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            ArgumentCaptor<Payment> paymentCaptor = ArgumentCaptor.forClass(Payment.class);
            verify(paymentRepo, atLeastOnce()).save(paymentCaptor.capture());
            assertThat(paymentCaptor.getAllValues()).anyMatch(p -> "succeeded".equals(p.getStatus()));
            verify(referral).onPaymentSucceeded(basePayment);
        }

        /** Runs a receipt of {@code paid} birr through all the checks, for a payment that costs {@code priceMinor}. */
        private FinalizationResult pay(long priceMinor, String paid, boolean ourAccount) {
            basePayment.setAmountMinor(priceMinor);
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(entitlementRepo.save(any())).thenAnswer(inv -> {
                var e = inv.getArgument(0, com.habeshadrive.theorytest.module.payment.domain.Entitlement.class);
                e.setId(1L);
                return e;
            });
            return svc.applyTerminalVerification(10L, successResult(true, new BigDecimal(paid), ourAccount),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);
        }

        @Test
        @DisplayName("more than the price → succeeded, and the received amount is recorded before the commission")
        void overpaymentSucceedsAndIsRecorded() {
            Long[] seenByReferral = new Long[1];
            doAnswer(inv -> {
                seenByReferral[0] = inv.getArgument(0, Payment.class).getReceivedAmountMinor();
                return null;
            }).when(referral).onPaymentSucceeded(any());

            assertThat(pay(50000L, "510.00", true).getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            assertThat(basePayment.getStatus()).isEqualTo("succeeded");
            assertThat(basePayment.getAmountMinor()).isEqualTo(50000L);
            assertThat(basePayment.getReceivedAmountMinor()).isEqualTo(51000L);
            assertThat(basePayment.getEntitlement()).isNotNull();
            assertThat(seenByReferral[0]).isEqualTo(51000L);
        }

        @Test
        @DisplayName("exactly the price → no separate received amount")
        void exactPaymentRecordsNoReceivedAmount() {
            assertThat(pay(50000L, "500.00", true).getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            assertThat(basePayment.getReceivedAmountMinor()).isNull();
        }

        @Test
        @DisplayName("with a discount the discounted price is what counts, not the list price")
        void discountedPriceIsTheMinimum() {
            basePayment.setListAmountMinor(50000L);
            basePayment.setReferralDiscountMinor(5000L);

            assertThat(pay(45000L, "460.00", true).getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            assertThat(basePayment.getReceivedAmountMinor()).isEqualTo(46000L);
        }

        @Test
        @DisplayName("less than the discounted price → failed")
        void lessThanTheDiscountedPriceFails() {
            basePayment.setListAmountMinor(50000L);
            basePayment.setReferralDiscountMinor(5000L);

            FinalizationResult fr = pay(45000L, "449.99", true);
            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.FAILED);
            assertThat(fr.getReason()).isEqualTo("amount_mismatch");
            assertThat(basePayment.getReceivedAmountMinor()).isNull();
        }

        @Test
        @DisplayName("more than the price but to another account → failed")
        void overpaymentToAnotherAccountFails() {
            FinalizationResult fr = pay(50000L, "510.00", false);
            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.FAILED);
            assertThat(fr.getReason()).isEqualTo("wrong_receiver_account");
            assertThat(basePayment.getEntitlement()).isNull();
        }

        @Test
        @DisplayName("less than the price → failed, receipt unclaimed")
        void amountMismatchFailsPaymentReceiptUnclaimed() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult wrong = successResult(true, new BigDecimal("50.00"), true);

            FinalizationResult fr = svc.applyTerminalVerification(10L, wrong,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.FAILED);
            assertThat(fr.getReason()).isEqualTo("amount_mismatch");
            ArgumentCaptor<Payment> cap = ArgumentCaptor.forClass(Payment.class);
            verify(paymentRepo, atLeastOnce()).save(cap.capture());
            assertThat(cap.getAllValues()).anyMatch(p -> "failed".equals(p.getStatus()));
            assertThat(cap.getAllValues()).noneMatch(p -> p.getProviderTransactionId() != null);
        }

        @Test
        @DisplayName("settlement unmatched → review_required")
        void settlementUnmatchedFailsPaymentReceiptUnclaimed() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult unmatched = successResult(true, new BigDecimal("100.00"), false);

            FinalizationResult fr = svc.applyTerminalVerification(10L, unmatched,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.FAILED);
            assertThat(fr.getReason()).isEqualTo("wrong_receiver_account");
            ArgumentCaptor<Payment> cap = ArgumentCaptor.forClass(Payment.class);
            verify(paymentRepo, atLeastOnce()).save(cap.capture());
            assertThat(cap.getAllValues()).anyMatch(p -> "failed".equals(p.getStatus()));
            assertThat(cap.getAllValues()).noneMatch(p -> p.getProviderTransactionId() != null);
        }

        @Test
        @DisplayName("receiver matched by name only → review_required, no entitlement")
        void nameOnlySettlementGoesToReview() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult r = successResult(true, new BigDecimal("100.00"), true);
            r.setSettlementAccountMatch(SettlementAccountMatch.builder().matched(true).ambiguous(false)
                    .matchConfidence("medium").matchType("name").candidateCount(1)
                    .reason("receiver_name_only").requiresReview(true).build());

            FinalizationResult fr = svc.applyTerminalVerification(10L, r,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.REVIEW_REQUIRED);
            assertThat(fr.getReason()).isEqualTo("receiver_name_only");
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("Veritas payment success → entitlement provider VERITAS")
        void veritasSuccessRecordsVeritasProvider() {
            basePayment.setVerificationMode("veritas");
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(entitlementRepo.findActiveEntitlementIgnoringExpiration(any(), any())).thenReturn(Optional.empty());
            when(entitlementRepo.save(any())).thenAnswer(inv -> {
                var e = inv.getArgument(0, com.habeshadrive.theorytest.module.payment.domain.Entitlement.class);
                e.setId(1L);
                return e;
            });
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            FinalizationResult fr = svc.applyTerminalVerification(10L, successResult(true, new BigDecimal("100.00"), true),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            ArgumentCaptor<com.habeshadrive.theorytest.module.payment.domain.Entitlement> cap =
                    ArgumentCaptor.forClass(com.habeshadrive.theorytest.module.payment.domain.Entitlement.class);
            verify(entitlementRepo).save(cap.capture());
            assertThat(cap.getValue().getProvider())
                    .isEqualTo(com.habeshadrive.theorytest.module.payment.domain.PaymentProvider.VERITAS);
        }

        @Test
        @DisplayName("provider transaction too old → expired")
        void oldTransferGoesToExpired() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult old = NormalizedVerifyEtResult.builder()
                    .processingStatus("completed").status("success").verified(true)
                    .bank(BANK_CODE).currency("ETB").amount(new BigDecimal("100.00"))
                    .settledAmount(new BigDecimal("100.00")).transactionNumber("TXN001")
                    .providerTransactionAt(Instant.now().minus(java.time.Duration.ofHours(30)))
                    .settlementAccountMatch(SettlementAccountMatch.builder()
                            .matched(true).ambiguous(false).matchConfidence("high").candidateCount(1).build())
                    .confirmationHistory(ConfirmationHistory.builder().confirmedBefore(false)
                            .isFirstConfirmation(true).build())
                    .rawPayload(Map.of()).build();

            FinalizationResult fr = svc.applyTerminalVerification(10L, old,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.EXPIRED);
            assertThat(fr.getReason()).isEqualTo("transfer_too_old");
        }

        @Test
        @DisplayName("payment deadline elapsed → expired")
        void paymentDeadlineElapsedGoesToExpired() {
            basePayment.setPaymentExpiresAt(Instant.now().minusSeconds(60));
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult result = successResult(true, new BigDecimal("100.00"), true);

            FinalizationResult fr = svc.applyTerminalVerification(10L, result,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.EXPIRED);
            assertThat(fr.getReason()).isEqualTo("payment_deadline_elapsed");
        }

        @Test
        @DisplayName("provider result not completed (queued 202) → pending, no terminal applied")
        void queuedResultReturnsPending() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult queued = NormalizedVerifyEtResult.builder()
                    .processingStatus("queued").requestId(UUID.randomUUID().toString())
                    .rawPayload(Map.of()).build();

            FinalizationResult fr = svc.applyTerminalVerification(10L, queued,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.PENDING);
            verify(paymentRepo, never()).save(argThat(p -> "succeeded".equals(p.getStatus())));
        }

        @Test
        @DisplayName("already finalized → idempotent ALREADY_APPLIED")
        void alreadyFinalizedIsIdempotent() {
            baseVerification.setTerminalAppliedAt(Instant.now());
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));

            NormalizedVerifyEtResult result = successResult(true, new BigDecimal("100.00"), true);

            FinalizationResult fr = svc.applyTerminalVerification(10L, result,
                    PaymentFinalizationService.ResultSource.WEBHOOK);

            assertThat(fr.isAlreadyApplied()).isTrue();
            verify(paymentRepo, never()).save(any());
        }

        @Test
        @DisplayName("same receipt sent by two learners at once → the second waits for the receipt lock, then goes to review")
        void concurrentDuplicateReceiptGoesToReview() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            // What the first learner's transaction committed while this one waited for the lock.
            Payment winner = Payment.builder().id(200L).userId(UUID.randomUUID()).status("succeeded").build();
            when(paymentRepo.findByProviderTransactionIdAndPaymentMethodRef_Id(any(), eq(basePayment.getPaymentMethodRef().getId())))
                    .thenReturn(Optional.of(winner));

            FinalizationResult fr = svc.applyTerminalVerification(10L, successResult(true, new BigDecimal("100.00"), true),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.REVIEW_REQUIRED);
            assertThat(fr.getReason()).isEqualTo("duplicate_receipt_consumed");
            var order = inOrder(locks, paymentRepo);
            order.verify(locks).lock(org.mockito.ArgumentMatchers.startsWith("receipt:" + basePayment.getPaymentMethodRef().getId() + ":"));
            order.verify(paymentRepo).findByProviderTransactionIdAndPaymentMethodRef_Id(any(), any());
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("a receipt sent to admin review is held, so it cannot pass for another payment meanwhile")
        void reviewHoldsTheReceipt() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            NormalizedVerifyEtResult r = successResult(true, new BigDecimal("100.00"), true);
            r.setSettlementAccountMatch(SettlementAccountMatch.builder().matched(true).ambiguous(false)
                    .matchConfidence("medium").matchType("name").candidateCount(1)
                    .reason("receiver_name_only").requiresReview(true).build());

            FinalizationResult fr = svc.applyTerminalVerification(10L, r, PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getReason()).isEqualTo("receiver_name_only");
            assertThat(basePayment.getStatus()).isEqualTo("review_required");
            assertThat(basePayment.getProviderTransactionId()).isEqualTo("TXN001");
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("a receipt held by a payment under review → the second payment goes to review too, no access")
        void receiptHeldByAPaymentUnderReview() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            Payment waiting = Payment.builder().id(201L).status("review_required").providerTransactionId("TXN001").build();
            when(paymentRepo.findByProviderTransactionIdAndPaymentMethodRef_Id(eq("TXN001"), eq(1L))).thenReturn(Optional.of(waiting));

            FinalizationResult fr = svc.applyTerminalVerification(10L, successResult(true, new BigDecimal("100.00"), true),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getReason()).isEqualTo("receipt_already_processing");
            assertThat(basePayment.getProviderTransactionId()).isNull();
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("a receipt an admin approved before receipts were recorded (matched on the typed number) → review")
        void receiptUsedByAnEarlierAdminApproval() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(jdbc.queryForList(org.mockito.ArgumentMatchers.anyString(), eq(Long.class), eq(1L), eq(100L), eq("TXN001")))
                    .thenReturn(List.of(300L));
            when(paymentRepo.findById(300L)).thenReturn(Optional.of(Payment.builder().id(300L).status("succeeded").build()));

            FinalizationResult fr = svc.applyTerminalVerification(10L, successResult(true, new BigDecimal("100.00"), true),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getReason()).isEqualTo("duplicate_receipt_consumed");
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("the transfer age limit comes from Settings (payment.max_transfer_age_hours)")
        void transferAgeLimitFromSettings() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            lenient().when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(jdbc.query(org.mockito.ArgumentMatchers.anyString(),
                    org.mockito.ArgumentMatchers.<org.springframework.jdbc.core.ResultSetExtractor<String>>any(),
                    eq(BillingSettings.MAX_TRANSFER_AGE_HOURS))).thenReturn("1");
            NormalizedVerifyEtResult r = successResult(true, new BigDecimal("100.00"), true);
            r.setProviderTransactionAt(Instant.now().minus(java.time.Duration.ofHours(2)));

            FinalizationResult fr = svc.applyTerminalVerification(10L, r, PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.EXPIRED);
            assertThat(fr.getReason()).isEqualTo("transfer_too_old");
            verify(entitlementRepo, never()).save(any());
        }

        @Test
        @DisplayName("successful receipt → the user's entitlement is locked before it is read or written")
        void entitlementIsLockedBeforeItIsRead() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            lenient().when(entitlementRepo.findActiveEntitlementIgnoringExpiration(any(), any())).thenReturn(Optional.empty());
            when(entitlementRepo.save(any())).thenAnswer(inv -> {
                com.habeshadrive.theorytest.module.payment.domain.Entitlement e = inv.getArgument(0);
                e.setId(99L);
                return e;
            });
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            FinalizationResult fr = svc.applyTerminalVerification(10L, successResult(true, new BigDecimal("100.00"), true),
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.SUCCEEDED);
            var order = inOrder(locks, entitlementRepo);
            order.verify(locks).lock(org.mockito.ArgumentMatchers.startsWith("entitlement:" + basePayment.getUserId() + ":"));
            order.verify(entitlementRepo).save(any());
        }

        @Test
        @DisplayName("confirmationHistory.confirmedBefore=true → review_required (duplicate_receipt_confirmed_before)")
        void confirmedBeforeGoesToReview() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(paymentRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult dup = NormalizedVerifyEtResult.builder()
                    .processingStatus("completed").status("success").verified(true)
                    .bank(BANK_CODE).currency("ETB").amount(new BigDecimal("100.00"))
                    .settledAmount(new BigDecimal("100.00")).transactionNumber("TXN001")
                    .providerTransactionAt(Instant.now().minusSeconds(60))
                    .settlementAccountMatch(SettlementAccountMatch.builder()
                            .matched(true).ambiguous(false).matchConfidence("high").candidateCount(1).build())
                    .confirmationHistory(ConfirmationHistory.builder()
                            .confirmedBefore(true).isFirstConfirmation(false).build())
                    .rawPayload(Map.of()).build();

            FinalizationResult fr = svc.applyTerminalVerification(10L, dup,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.REVIEW_REQUIRED);
            assertThat(fr.getReason()).isEqualTo("duplicate_receipt_confirmed_before");
        }
    }

    // ====================================================================
    // BillingWebhookService — Verify.et webhook tests
    // ====================================================================

    @Nested
    @DisplayName("BillingWebhookService — processVerifyEtWebhook")
    class WebhookTests {

        @Mock com.habeshadrive.theorytest.module.payment.gateway.ChapaGatewayAdapter onlineGateway;
        private BillingWebhookService webhookService;
        private final UUID REQUEST_ID = UUID.randomUUID();

        @BeforeEach
        void init() {
            webhookService = new BillingWebhookService(
                    webhookEventRepo, paymentRepo, verificationRepo,
                    onlineGateway, verifyEtAdapter, finalizationService,
                    new com.fasterxml.jackson.databind.ObjectMapper());
        }

        @Test
        @DisplayName("duplicate delivery (same X-Webhook-Delivery-Id) — idempotent, no double-finalization")
        void duplicateWebhookDeliveryIsIgnored() {
            when(webhookEventRepo.save(any()))
                    .thenThrow(new DataIntegrityViolationException("unique constraint"));

            webhookService.processVerifyEtWebhook("DELIVERY-1", "verification.result",
                    "{\"requestId\":\"" + REQUEST_ID + "\"}", true);

            verify(finalizationService, never()).applyTerminalVerification(any(), any(), any());
        }

        @Test
        @DisplayName("signed webhook with terminal result → applyTerminalVerification called")
        void signedWebhookCallsFinalization() {
            baseVerification.setVerifyRequestId(REQUEST_ID);
            when(webhookEventRepo.save(any())).thenReturn(WebhookEvent.builder()
                    .id(1L).providerCode("verify_et").providerEventId("DELIVERY-2").build());
            when(verificationRepo.findByVerifyRequestId(REQUEST_ID))
                    .thenReturn(Optional.of(baseVerification));
            when(finalizationService.applyTerminalVerification(any(), any(), any()))
                    .thenReturn(FinalizationResult.succeeded());

            String payload = buildWebhookPayload(REQUEST_ID, "completed", "success", true,
                    "100.00", "TXN001");

            webhookService.processVerifyEtWebhook("DELIVERY-2", "verification.result", payload, true);

            verify(finalizationService).applyTerminalVerification(
                    eq(10L), any(NormalizedVerifyEtResult.class),
                    eq(PaymentFinalizationService.ResultSource.WEBHOOK));
        }

        @Test
        @DisplayName("unsigned webhook — re-fetches result from Verify.et before finalizing")
        void unsignedWebhookRefetchesResult() {
            baseVerification.setVerifyRequestId(REQUEST_ID);
            NormalizedVerifyEtResult fetched = successResult(true, new BigDecimal("100.00"), true);
            fetched.setProcessingStatus("completed");

            when(webhookEventRepo.save(any())).thenReturn(WebhookEvent.builder()
                    .id(2L).providerCode("verify_et").providerEventId("DELIVERY-3").build());
            when(verificationRepo.findByVerifyRequestId(REQUEST_ID))
                    .thenReturn(Optional.of(baseVerification));
            when(verifyEtAdapter.fetchResult(REQUEST_ID)).thenReturn(fetched);
            when(finalizationService.applyTerminalVerification(any(), any(), any()))
                    .thenReturn(FinalizationResult.succeeded());

            webhookService.processVerifyEtWebhook("DELIVERY-3", "verification.result",
                    "{\"requestId\":\"" + REQUEST_ID + "\"}", false);

            verify(verifyEtAdapter).fetchResult(REQUEST_ID);
            verify(finalizationService).applyTerminalVerification(
                    eq(10L), eq(fetched), eq(PaymentFinalizationService.ResultSource.WEBHOOK));
        }

        @Test
        @DisplayName("webhook for unknown requestId — silently skipped, no error")
        void webhookForUnknownRequestIdIsSkipped() {
            when(webhookEventRepo.save(any())).thenReturn(WebhookEvent.builder()
                    .id(3L).providerCode("verify_et").providerEventId("DELIVERY-4").build());
            when(verificationRepo.findByVerifyRequestId(any())).thenReturn(Optional.empty());

            webhookService.processVerifyEtWebhook("DELIVERY-4", null,
                    "{\"requestId\":\"" + UUID.randomUUID() + "\"}", true);

            verify(finalizationService, never()).applyTerminalVerification(any(), any(), any());
        }

        private String buildWebhookPayload(UUID requestId, String processingStatus,
                                            String status, boolean verified,
                                            String amount, String txNum) {
            return "{"
                    + "\"requestId\":\"" + requestId + "\","
                    + "\"verification\":{"
                    + "  \"status\":\"" + status + "\","
                    + "  \"verified\":" + verified + ","
                    + "  \"processingStatus\":\"" + processingStatus + "\""
                    + "},"
                    + "\"data\":[{"
                    + "  \"bank\":\"" + BANK_CODE + "\","
                    + "  \"transactionNumber\":\"" + txNum + "\","
                    + "  \"amount\":" + amount + ","
                    + "  \"currency\":\"ETB\","
                    + "  \"timestamp\":\"" + Instant.now().minusSeconds(60).toString() + "\","
                    + "  \"settlementAccountMatch\":{"
                    + "    \"matched\":true,\"ambiguous\":false,\"matchConfidence\":\"high\","
                    + "    \"candidateCount\":1"
                    + "  },"
                    + "  \"confirmationHistory\":{"
                    + "    \"confirmedBefore\":false,\"isFirstConfirmation\":true"
                    + "  }"
                    + "}]"
                    + "}";
        }
    }

    // ====================================================================
    // BillingWebhookController — HMAC signature tests (guide §9.3)
    // Signs: HMAC-SHA256( timestamp + "." + rawBody ), hex-encoded, "sha256=" prefix.
    // ====================================================================

    @Nested
    @DisplayName("BillingWebhookController — HMAC signature verification")
    class WebhookControllerHmacTests {

        private BillingWebhookController controller;

        private static final String SECRET = "test-hmac-secret";
        private static final byte[] BODY = "{\"requestId\":\"abc123\"}".getBytes(StandardCharsets.UTF_8);
        private static final String TIMESTAMP = "1700000000";

        @BeforeEach
        void setup() {
            VerifyEtProperties props = new VerifyEtProperties();
            props.setWebhookSigningSecret(SECRET);
            props.setRequireWebhookSignature(true);
            BillingWebhookService mockSvc = mock(BillingWebhookService.class);
            controller = new BillingWebhookController(mockSvc, props);
        }

        private String computeHmac(String ts, byte[] body, String secret) throws Exception {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] input = (ts + "." + new String(body, StandardCharsets.UTF_8))
                    .getBytes(StandardCharsets.UTF_8);
            return "sha256=" + HexFormat.of().formatHex(mac.doFinal(input));
        }

        @Test
        @DisplayName("correct HMAC(timestamp.body) with sha256= prefix → 200 OK")
        void correctHmacWithTimestampAccepted() throws Exception {
            String sig = computeHmac(TIMESTAMP, BODY, SECRET);
            var resp = controller.handleVerifyEtWebhook("DELIVERY-H1", sig,
                    "verification.completed", TIMESTAMP, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(200);
        }

        @Test
        @DisplayName("HMAC over body-only (old format without timestamp) → 401")
        void hmacOverBodyOnlyRejected() throws Exception {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String oldSig = "sha256=" + HexFormat.of().formatHex(mac.doFinal(BODY));
            var resp = controller.handleVerifyEtWebhook("DELIVERY-H2", oldSig,
                    "verification.completed", TIMESTAMP, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(401);
        }

        @Test
        @DisplayName("null timestamp causes HMAC mismatch → 401")
        void nullTimestampRejected() throws Exception {
            String sig = computeHmac(TIMESTAMP, BODY, SECRET);
            var resp = controller.handleVerifyEtWebhook("DELIVERY-H3", sig,
                    "verification.completed", null, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(401);
        }

        @Test
        @DisplayName("missing signature when requireWebhookSignature=true → 401")
        void missingSignatureRejected() {
            var resp = controller.handleVerifyEtWebhook("DELIVERY-H4", null,
                    "verification.completed", TIMESTAMP, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(401);
        }

        @Test
        @DisplayName("wrong secret produces mismatch → 401")
        void wrongSecretRejected() throws Exception {
            String sig = computeHmac(TIMESTAMP, BODY, "wrong-secret");
            var resp = controller.handleVerifyEtWebhook("DELIVERY-H5", sig,
                    "verification.completed", TIMESTAMP, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(401);
        }

        @Test
        @DisplayName("missing X-Webhook-Delivery-Id → 400")
        void missingDeliveryIdRejected() {
            var resp = controller.handleVerifyEtWebhook(null, null,
                    "verification.completed", TIMESTAMP, null, BODY);
            assertThat(resp.getStatusCode().value()).isEqualTo(400);
        }
    }

    // ====================================================================
    // 202 queued response — payment stays pending, no active polling
    // ====================================================================

    @Nested
    @DisplayName("applyTerminalVerification — 202 queued result")
    class QueuedResultTests {

        @Mock com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository entitlementRepo;
        private PaymentFinalizationService svc;

        @BeforeEach
        void init() {
            lenient().when(billingProperties.getMaxTransferAgeHours()).thenReturn(24);
            var locks = org.mockito.Mockito.mock(com.habeshadrive.theorytest.common.util.TransactionLocks.class);
            svc = new PaymentFinalizationService(
                    paymentRepo, verificationRepo, entitlementRepo, billingProperties, locks,
                    new ReceiptGuard(paymentRepo, verificationRepo, locks, org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class)),
                    new BillingSettings(org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class), billingProperties),
                    org.mockito.Mockito.mock(com.habeshadrive.theorytest.module.referral.service.ReferralService.class));
        }

        @Test
        @DisplayName("202 queued result → PENDING outcome, payment status unchanged")
        void queuedResultLeavesPaymentPending() {
            when(verificationRepo.lockById(10L)).thenReturn(Optional.of(baseVerification));
            when(paymentRepo.lockById(100L)).thenReturn(Optional.of(basePayment));
            when(verificationRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

            NormalizedVerifyEtResult queued = NormalizedVerifyEtResult.builder()
                    .processingStatus("queued")
                    .requestId(UUID.randomUUID().toString())
                    .rawPayload(Map.of())
                    .build();

            FinalizationResult fr = svc.applyTerminalVerification(10L, queued,
                    PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);

            assertThat(fr.getOutcome()).isEqualTo(FinalizationResult.Outcome.PENDING);
            verify(paymentRepo, never()).save(argThat(p -> !"verification_pending".equals(p.getStatus())));
            verify(entitlementRepo, never()).save(any());
        }
    }
}
