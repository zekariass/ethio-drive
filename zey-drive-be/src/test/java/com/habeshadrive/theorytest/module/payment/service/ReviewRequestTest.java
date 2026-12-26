package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.TooManyRequestsException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitVerificationRequest;
import com.habeshadrive.theorytest.module.payment.repository.PaymentMethodRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** "Ask us to check": a learner sends a refused transfer to the admin review list. */
@ExtendWith(MockitoExtension.class)
class ReviewRequestTest {

    @Mock PaymentRepository paymentRepository;
    @Mock PaymentMethodRepository paymentMethodRepository;
    @Mock TransactionLocks transactionLocks;
    @Mock BillingProperties billingProperties;
    @InjectMocks BillingService service;

    private static final UUID USER = UUID.randomUUID();

    private static Payment payment(String status) {
        return Payment.builder().id(5L).userId(USER).paymentReference("PAY-5").paymentChannel("MANUAL_TRANSFER")
                .status(status).amountMinor(100L).currency("ETB").verificationFailureCode("receipt_not_verified")
                .verificationSubmissionSnapshot(Map.of("reference", "FT24123ABCDE"))
                .createdAt(Instant.now().minus(Duration.ofHours(1))).build();
    }

    private void stored(Payment p) {
        when(paymentRepository.findIdByPaymentReference("PAY-5")).thenReturn(Optional.of(5L));
        when(paymentRepository.lockById(5L)).thenReturn(Optional.of(p));
        lenient().when(paymentRepository.save(any(Payment.class))).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void refusedTransferGoesToReviewWithTheNote() {
        for (String status : new String[] {"failed", "expired"}) {
            Payment p = payment(status);
            stored(p);

            var res = service.requestReview(USER, "PAY-5", "  I paid from my brother's account ");

            assertThat(res.getStatus()).isEqualTo("review_required");
            assertThat(res.getCanRequestReview()).isFalse();
            assertThat(p.getReviewRequestNote()).isEqualTo("I paid from my brother's account");
            assertThat(p.getReviewRequestedAt()).isNotNull();
            // The reason stays for the admin, and the unconfirmed receipt is not held against its real payer.
            assertThat(p.getVerificationFailureCode()).isEqualTo("receipt_not_verified");
            assertThat(p.getProviderTransactionId()).isNull();
        }
    }

    @Test
    void askingAgainWhileItWaitsChangesNothing() {
        Payment p = payment("review_required");
        stored(p);
        assertThat(service.requestReview(USER, "PAY-5", "again").getStatus()).isEqualTo("review_required");
        assertThat(p.getReviewRequestNote()).isNull();
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void anAdminDecisionStands() {
        Payment p = payment("failed");
        p.setReviewedAt(Instant.now());
        stored(p);
        assertThatThrownBy(() -> service.requestReview(USER, "PAY-5", null)).isInstanceOf(BadRequestException.class);
        assertThat(p.getStatus()).isEqualTo("failed");
    }

    @Test
    void onlyTheOwnerMayAsk() {
        stored(payment("failed"));
        assertThatThrownBy(() -> service.requestReview(UUID.randomUUID(), "PAY-5", null))
                .isInstanceOf(BadRequestException.class);
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void openRequestsAreLimited() {
        stored(payment("failed"));
        when(paymentRepository.countByUserIdAndStatusAndReviewRequestedAtIsNotNull(USER, "review_required")).thenReturn(3L);
        assertThatThrownBy(() -> service.requestReview(USER, "PAY-5", null)).isInstanceOf(TooManyRequestsException.class);
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void whichPaymentsCanBeSentForReview() {
        Instant now = Instant.now();
        assertThat(BillingService.canRequestReview(payment("failed"), now)).isTrue();
        for (String s : new String[] {"succeeded", "refunded", "review_required", "verification_pending"}) {
            assertThat(BillingService.canRequestReview(payment(s), now)).as(s).isFalse();
        }
        Payment online = payment("failed");
        online.setPaymentChannel("ONLINE_PAYMENT");
        assertThat(BillingService.canRequestReview(online, now)).isFalse();
        Payment noReceipt = payment("expired");
        noReceipt.setVerificationSubmissionSnapshot(null);
        assertThat(BillingService.canRequestReview(noReceipt, now)).isFalse();
        Payment old = payment("failed");
        old.setCreatedAt(now.minus(Duration.ofDays(31)));
        assertThat(BillingService.canRequestReview(old, now)).isFalse();
    }

    @Test
    void impossibleReceiptDetailsCreateNoPayment() {
        when(paymentMethodRepository.findById(3L)).thenReturn(Optional.of(PaymentMethod.builder()
                .id(3L).code("TELEBIRR").paymentChannel("MANUAL_TRANSFER").isActive(true).verificationRail("TELEBIRR").build()));
        assertThatThrownBy(() -> service.submitVerification(USER, SubmitVerificationRequest.builder()
                .subscriptionPackageId(1L).paymentMethodId(3L).referenceNumber("someone@example.com").build()))
                .isInstanceOfSatisfying(ReceiptDetailsException.class,
                        e -> assertThat(e.getReason()).isEqualTo("not_a_receipt_number"));
        verifyNoInteractions(paymentRepository);
    }
}
