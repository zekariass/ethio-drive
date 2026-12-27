package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminPaymentVerificationServiceTest {

    @Mock PaymentRepository paymentRepository;
    @Mock UserRepository userRepository;
    @Mock com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository verificationRepository;
    @Mock PaymentFinalizationService finalization;
    @Mock ReceiptGuard receiptGuard;
    @InjectMocks AdminPaymentVerificationService service;

    private final UUID admin = UUID.randomUUID();

    private Payment payment(String status) {
        Payment p = Payment.builder().id(7L).paymentReference("ZD-7").paymentChannel("MANUAL_TRANSFER")
                .amountMinor(15000L).currency("ETB").subscriptionPeriodSnapshot("1_MONTH").build();
        p.setStatus(status);
        p.setUserId(null);
        when(paymentRepository.lockById(7L)).thenReturn(Optional.of(p));
        lenient().when(paymentRepository.save(any(Payment.class))).thenAnswer(i -> i.getArgument(0));
        return p;
    }

    @Test
    void approvesFlaggedPaymentAndGrantsAccess() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("duplicate_receipt_consumed");

        var res = service.approvePayment(admin, 7L, "Checked the bank statement", null);

        assertThat(p.getStatus()).isEqualTo("succeeded");
        assertThat(p.getReceivedAmountMinor()).isNull();
        assertThat(p.getVerificationMode()).isEqualTo("admin_review");
        assertThat(res.getVerificationFailureCode()).isEqualTo("duplicate_receipt_consumed");
        verify(finalization).finalizePayment(eq(p), any(), any());
    }

    private static com.habeshadrive.theorytest.module.payment.domain.PaymentMethod cbe() {
        return com.habeshadrive.theorytest.module.payment.domain.PaymentMethod.builder().id(1L).code("CBE").build();
    }

    @Test
    void approvalIsRefusedWhenTheReceiptAlreadyGaveAccess() {
        Payment p = payment("review_required");
        p.setPaymentMethodRef(cbe());
        when(receiptGuard.receiptOf(p)).thenReturn("FT123");
        when(receiptGuard.lockAndFindOther(1L, "FT123", 7L))
                .thenReturn(Optional.of(Payment.builder().id(3L).paymentReference("ZD-3").status("succeeded").build()));

        assertThatThrownBy(() -> service.approvePayment(admin, 7L, "ok", null))
                .isInstanceOf(com.habeshadrive.theorytest.common.exception.ConflictException.class)
                .hasMessageContaining("ZD-3");
        assertThat(p.getStatus()).isEqualTo("review_required");
        verify(finalization, never()).finalizePayment(any(), any(), any());
    }

    @Test
    void approvalIsRefusedWhileAnotherPaymentWithTheReceiptWaits() {
        Payment p = payment("review_required");
        p.setPaymentMethodRef(cbe());
        when(receiptGuard.receiptOf(p)).thenReturn("FT123");
        when(receiptGuard.lockAndFindOther(1L, "FT123", 7L))
                .thenReturn(Optional.of(Payment.builder().id(4L).paymentReference("ZD-4").status("review_required").build()));

        assertThatThrownBy(() -> service.approvePayment(admin, 7L, "ok", null))
                .isInstanceOf(com.habeshadrive.theorytest.common.exception.ConflictException.class)
                .hasMessageContaining("ZD-4");
        verify(finalization, never()).finalizePayment(any(), any(), any());
    }

    @Test
    void approvalRecordsTheReceipt() {
        Payment p = payment("verification_pending");
        p.setPaymentMethodRef(cbe());
        when(receiptGuard.receiptOf(p)).thenReturn("FT123");
        when(receiptGuard.lockAndFindOther(1L, "FT123", 7L)).thenReturn(Optional.empty());

        service.approvePayment(admin, 7L, "Checked the bank statement", null);

        assertThat(p.getStatus()).isEqualTo("succeeded");
        assertThat(p.getProviderTransactionId()).isEqualTo("FT123");
        verify(finalization).finalizePayment(eq(p), any(), any());
    }

    @Test
    void approvalTakesTheReceiptFromARejectedPayment() {
        Payment p = payment("review_required");
        p.setPaymentMethodRef(cbe());
        Payment rejected = Payment.builder().id(5L).paymentReference("ZD-5").status("failed").providerTransactionId("FT123").build();
        when(receiptGuard.receiptOf(p)).thenReturn("FT123");
        when(receiptGuard.lockAndFindOther(1L, "FT123", 7L)).thenReturn(Optional.of(rejected));

        service.approvePayment(admin, 7L, "The real payer", null);

        assertThat(rejected.getProviderTransactionId()).isNull();
        verify(paymentRepository).saveAndFlush(rejected);
        assertThat(p.getProviderTransactionId()).isEqualTo("FT123");
    }

    @Test
    void rejectionGivesTheReceiptBack() {
        Payment p = payment("review_required");
        p.setProviderTransactionId("FT123");

        service.rejectPayment(admin, 7L, "Not our transfer");

        assertThat(p.getStatus()).isEqualTo("failed");
        assertThat(p.getProviderTransactionId()).isNull();
    }

    @Test
    void recordsDifferentReceivedAmount() {
        Payment p = payment("review_required");

        var res = service.approvePayment(admin, 7L, "Paid 120 birr; accepted", 12000L);

        assertThat(p.getReceivedAmountMinor()).isEqualTo(12000L);
        assertThat(p.getAmountMinor()).isEqualTo(15000L);
        assertThat(res.getReceivedAmountMinor()).isEqualTo(12000L);
    }

    @Test
    void sameAmountAsPriceIsNotStoredSeparately() {
        Payment p = payment("verification_pending");

        service.approvePayment(admin, 7L, null, 15000L);

        assertThat(p.getReceivedAmountMinor()).isNull();
        assertThat(p.getStatus()).isEqualTo("succeeded");
    }

    @Test
    void differentAmountNeedsANote() {
        Payment p = payment("review_required");

        assertThatThrownBy(() -> service.approvePayment(admin, 7L, " ", 12000L))
                .isInstanceOf(BadRequestException.class);
        assertThat(p.getStatus()).isEqualTo("review_required");
        verifyNoInteractions(finalization);
    }

    @Test
    void cannotApproveASucceededOrFailedPayment() {
        payment("failed");
        assertThatThrownBy(() -> service.approvePayment(admin, 7L, "x", null)).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(finalization);
    }

    @Test
    void rejectsFlaggedPayment() {
        Payment p = payment("review_required");

        service.rejectPayment(admin, 7L, "Receipt was used for another payment");

        assertThat(p.getStatus()).isEqualTo("failed");
        assertThat(p.getFailedAt()).isNotNull();
        verifyNoInteractions(finalization);
    }

    @Test
    @SuppressWarnings("unchecked")
    void listDefaultsToBothReviewStatusesAndSplitsCommas() {
        Page<Payment> empty = new PageImpl<>(List.of());
        when(paymentRepository.findForAdminReview(any(Collection.class), any(), any(), any())).thenReturn(empty);

        service.listPaymentsForReview(null, null, null, PageRequest.of(0, 20));
        service.listPaymentsForReview("succeeded, failed", null, null, PageRequest.of(0, 20));

        verify(paymentRepository).findForAdminReview(eq(List.of("verification_pending", "review_required")), any(), any(), any());
        verify(paymentRepository).findForAdminReview(eq(List.of("succeeded", "failed")), any(), any(), any());
    }

    @Test
    void csvCellsAreQuotedAndFormulaSafe() {
        assertThat(BillingReportService.cell("a,b")).isEqualTo("\"a,b\"");
        assertThat(BillingReportService.cell("say \"hi\"")).isEqualTo("\"say \"\"hi\"\"\"");
        assertThat(BillingReportService.cell("=SUM(A1)")).isEqualTo("'=SUM(A1)");
        assertThat(BillingReportService.cell("+251911")).isEqualTo("'+251911");
        assertThat(BillingReportService.cell(null)).isEmpty();
        assertThat(BillingReportService.birr(15000)).isEqualTo("150.00");
        assertThat(BillingReportService.birr(5)).isEqualTo("0.05");
    }

    @Test
    void reportRejectsUnknownGroupingAndTooLongRanges() {
        assertThat(BillingReportService.groupBy(null)).isEqualTo("day");
        assertThat(BillingReportService.groupBy("Month")).isEqualTo("month");
        assertThatThrownBy(() -> BillingReportService.groupBy("quarter")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> BillingReportService.range("2010-01-01", "2026-12-16")).isInstanceOf(BadRequestException.class);
        var r = BillingReportService.range("2026-01-01", "2026-12-31");
        assertThat(r.start().toInstant().toString()).isEqualTo("2025-12-31T21:00:00Z");
    }

    // ---------- what a co-owner may not do ----------

    @org.junit.jupiter.api.AfterEach
    void signOut() {
        org.springframework.security.core.context.SecurityContextHolder.clearContext();
    }

    private void signInAsCoOwner() {
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken("co", null,
                        List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_CO_OWNER"))));
    }

    private void assertRefused(Payment p, org.assertj.core.api.ThrowableAssert.ThrowingCallable call, String says) {
        String before = p.getStatus();
        assertThatThrownBy(call)
                .isInstanceOf(com.habeshadrive.theorytest.common.exception.ForbiddenException.class)
                .hasMessageContaining(says);
        assertThat(p.getStatus()).isEqualTo(before);
        verify(finalization, never()).finalizePayment(any(), any(), any());
    }

    @Test
    void coOwnerApprovesAWaitingPaymentAtItsPrice() {
        Payment p = payment("verification_pending");
        signInAsCoOwner();

        service.approvePayment(admin, 7L, null, 15000L);

        assertThat(p.getStatus()).isEqualTo("succeeded");
        assertThat(p.getReceivedAmountMinor()).isNull();
        assertThat(p.getReviewedBy()).isEqualTo(admin);
        verify(finalization).finalizePayment(eq(p), any(), any());
    }

    @Test
    void coOwnerCannotChangeTheAmount() {
        Payment p = payment("review_required");
        signInAsCoOwner();
        assertRefused(p, () -> service.approvePayment(admin, 7L, "less", 100L), "different amount");
    }

    @Test
    void coOwnerCannotApproveAShortPayment() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("amount_mismatch");
        p.setVerificationFailureDetails(java.util.Map.of("expectedMinor", 15000L, "reportedMinor", 100));
        signInAsCoOwner();
        assertRefused(p, () -> service.approvePayment(admin, 7L, "ok", null), "Less than the price");
    }

    @Test
    void coOwnerCannotApproveAMismatchOfUnknownAmount() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("amount_mismatch");
        signInAsCoOwner();
        assertRefused(p, () -> service.approvePayment(admin, 7L, "ok", null), "Less than the price");
    }

    @Test
    void coOwnerMayApproveAnOverpayment() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("amount_mismatch");
        p.setVerificationFailureDetails(java.util.Map.of("reportedMinor", 20000L));
        signInAsCoOwner();

        service.approvePayment(admin, 7L, null, null);

        assertThat(p.getStatus()).isEqualTo("succeeded");
        assertThat(p.getReceivedAmountMinor()).isNull();
    }

    @Test
    void coOwnerCannotApproveMoneyPaidToAnotherAccount() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("wrong_receiver_account");
        signInAsCoOwner();
        assertRefused(p, () -> service.approvePayment(admin, 7L, "ok", null), "not paid to us");
    }

    @Test
    void coOwnerCannotApproveOrRejectTheirOwnPayment() {
        Payment p = payment("verification_pending");
        p.setUserId(admin);
        signInAsCoOwner();
        assertRefused(p, () -> service.approvePayment(admin, 7L, "ok", null), "your own payment");
        assertRefused(p, () -> service.rejectPayment(admin, 7L, "no"), "your own payment");
    }

    @Test
    void coOwnerRejectsAWaitingPayment() {
        Payment p = payment("review_required");
        p.setVerificationFailureCode("wrong_receiver_account");
        signInAsCoOwner();

        service.rejectPayment(admin, 7L, "Money did not arrive");

        assertThat(p.getStatus()).isEqualTo("failed");
    }
}
