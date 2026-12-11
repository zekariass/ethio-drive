package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PaymentVerificationRepository extends JpaRepository<PaymentVerification, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT pv FROM PaymentVerification pv WHERE pv.id = :id")
    Optional<PaymentVerification> lockById(@Param("id") Long id);

    Optional<PaymentVerification> findByVerifyRequestId(UUID verifyRequestId);

    Optional<PaymentVerification> findByProviderIdempotencyKey(String providerIdempotencyKey);

    Optional<PaymentVerification> findByPayment_IdAndClientSubmissionKey(Long paymentId, String clientSubmissionKey);

    @Query("SELECT pv FROM PaymentVerification pv WHERE pv.payment.id = :paymentId " +
           "AND pv.providerProcessingStatus IN ('created','submitted','queued','running')")
    Optional<PaymentVerification> findActiveAttemptByPaymentId(@Param("paymentId") Long paymentId);

    @Query("SELECT pv FROM PaymentVerification pv WHERE pv.payment.id = :paymentId " +
           "ORDER BY pv.createdAt DESC")
    List<PaymentVerification> findByPaymentIdOrderByCreatedAtDesc(@Param("paymentId") Long paymentId);

    @Query("SELECT pv FROM PaymentVerification pv WHERE " +
           "pv.providerProcessingStatus IN ('submitted','queued','running','unknown') " +
           "AND pv.createdAt < :before " +
           "AND pv.terminalAppliedAt IS NULL " +
           "ORDER BY pv.createdAt ASC")
    List<PaymentVerification> findStaleActiveAttempts(@Param("before") Instant before);
}
