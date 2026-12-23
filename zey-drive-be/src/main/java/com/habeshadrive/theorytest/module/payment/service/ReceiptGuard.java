package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * One receipt (transaction number) gives access once. A payment holds its receipt in
 * {@code provider_transaction_id} (unique per payment method) from the moment it succeeds or goes to
 * admin review, so no other payment can use that receipt meanwhile. An admin approval checks the same
 * rules, and a rejection gives the receipt back.
 */
@Component
@RequiredArgsConstructor
public class ReceiptGuard {

    private final PaymentRepository paymentRepository;
    private final PaymentVerificationRepository paymentVerificationRepository;
    private final TransactionLocks transactionLocks;
    private final JdbcTemplate jdbc;

    /** A transaction number in the form receipts are compared in: no spaces, capitals; null when blank. */
    public static String normalise(String ref) {
        if (ref == null) return null;
        String n = ref.replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
        return n.isEmpty() ? null : n;
    }

    /**
     * Locks the receipt until commit (a second check of the same receipt waits here) and returns another
     * payment that holds it, or that already gave access with it before receipts were recorded on admin
     * approval (matched on the number the learner typed).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Payment> lockAndFindOther(Long paymentMethodId, String txId, Long paymentId) {
        transactionLocks.lock("receipt:" + paymentMethodId + ":" + txId);
        Optional<Payment> holder = paymentRepository.findByProviderTransactionIdAndPaymentMethodRef_Id(txId, paymentMethodId);
        if (holder.isPresent() && !holder.get().getId().equals(paymentId)) return holder;
        List<Long> ids = jdbc.queryForList(
                "SELECT id FROM payments WHERE payment_method_id = ? AND status = 'succeeded' AND id <> ?"
                        + " AND provider_transaction_id IS NULL"
                        + " AND upper(regexp_replace(verification_submission_snapshot->>'reference', '\\s', '', 'g')) = ?"
                        + " ORDER BY id LIMIT 1",
                Long.class, paymentMethodId, paymentId == null ? -1L : paymentId, txId);
        return ids.isEmpty() ? Optional.empty() : paymentRepository.findById(ids.get(0));
    }

    /** Records the receipt on the payment when no other payment holds it. True when the payment now holds it. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean claimIfFree(Payment payment, String txId) {
        Long methodId = methodId(payment);
        if (methodId == null || txId == null) return false;
        if (txId.equals(payment.getProviderTransactionId())) return true;
        if (payment.getProviderTransactionId() != null) return false;
        if (lockAndFindOther(methodId, txId, payment.getId()).isPresent()) return false;
        payment.setProviderTransactionId(txId);
        return true;
    }

    /** The payment's receipt number: its claim, else the number Veritas returned, else what the learner typed. */
    public String receiptOf(Payment payment) {
        if (payment.getProviderTransactionId() != null) return normalise(payment.getProviderTransactionId());
        List<PaymentVerification> checks = paymentVerificationRepository.findByPaymentIdOrderByCreatedAtDesc(payment.getId());
        if (checks != null) {
            for (PaymentVerification v : checks) {
                if (v.getCanonicalTransactionId() != null) return normalise(v.getCanonicalTransactionId());
            }
        }
        Object typed = payment.getVerificationSubmissionSnapshot() != null
                ? payment.getVerificationSubmissionSnapshot().get("reference") : null;
        return typed != null ? normalise(typed.toString()) : null;
    }

    public static Long methodId(Payment payment) {
        return payment.getPaymentMethodRef() != null ? payment.getPaymentMethodRef().getId() : null;
    }
}
