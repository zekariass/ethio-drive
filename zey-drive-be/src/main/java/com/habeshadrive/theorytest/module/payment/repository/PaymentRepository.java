package com.habeshadrive.theorytest.module.payment.repository;

import com.habeshadrive.theorytest.module.payment.domain.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Page<Payment> findByUserId(UUID userId, Pageable pageable);

    Page<Payment> findByUserIdAndJurisdiction_Id(UUID userId, Long jurisdictionId, Pageable pageable);

    Page<Payment> findByUserIdAndStatus(UUID userId, String status, Pageable pageable);

    Page<Payment> findByUserIdAndJurisdiction_IdAndStatus(UUID userId, Long jurisdictionId, String status, Pageable pageable);

    Page<Payment> findByEntitlement_Id(Long entitlementId, Pageable pageable);

    /** The payments with this status that paid into one entitlement (a refund must know the others). */
    List<Payment> findByEntitlement_IdAndStatus(Long entitlementId, String status);

    Optional<Payment> findByPaymentReference(String paymentReference);

    /** Only the id, so that {@link #lockById} then reads the row fresh. */
    @Query("SELECT p.id FROM Payment p WHERE p.paymentReference = :reference")
    Optional<Long> findIdByPaymentReference(@Param("reference") String reference);

    boolean existsByUserIdAndStatus(UUID userId, String status);

    /** The learner's own review requests that still wait for an admin. */
    long countByUserIdAndStatusAndReviewRequestedAtIsNotNull(UUID userId, String status);

    long countByReferralPartnerId(Long referralPartnerId);

    /** Payments that used each partner's code: [partnerId, count]. */
    @Query("SELECT p.referralPartnerId, COUNT(p) FROM Payment p WHERE p.referralPartnerId IS NOT NULL GROUP BY p.referralPartnerId")
    List<Object[]> countByReferralPartner();

    Optional<Payment> findByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);

    Optional<Payment> findByGatewayReference(String gatewayReference);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.id = :id")
    Optional<Payment> lockById(@Param("id") Long id);

    Optional<Payment> findByProviderTransactionId(String providerTransactionId);

    Optional<Payment> findByProviderTransactionIdAndPaymentMethodRef_Id(
            String providerTransactionId, Long paymentMethodId);

    List<Payment> findByProviderTransactionIdAndUserId(String providerTransactionId, UUID userId);

    @Query("SELECT p FROM Payment p WHERE p.status = :status ORDER BY p.createdAt DESC")
    Page<Payment> findByStatus(@Param("status") String status, Pageable pageable);

    @Query("SELECT p FROM Payment p WHERE p.status IN :statuses AND " +
           "(:userId IS NULL OR p.userId = :userId) AND " +
           "(:paymentMethodId IS NULL OR p.paymentMethodRef.id = :paymentMethodId) " +
           "ORDER BY p.createdAt DESC")
    Page<Payment> findForAdminReview(
            @Param("statuses") java.util.Collection<String> statuses,
            @Param("userId") UUID userId,
            @Param("paymentMethodId") Long paymentMethodId,
            Pageable pageable);

    /** Open ArifPay payments for reconciliation, oldest first. */
    @Query("SELECT p FROM Payment p WHERE p.paymentChannel = 'ONLINE_PAYMENT' AND p.status IN ('initiated', 'pending') " +
           "AND p.checkoutMethod LIKE 'ARIFPAY%' ORDER BY p.createdAt ASC")
    List<Payment> findOpenArifPayPayments(Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE Payment p SET p.userId = :newUserId WHERE p.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
