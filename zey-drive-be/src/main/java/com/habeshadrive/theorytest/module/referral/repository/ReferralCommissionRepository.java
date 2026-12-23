package com.habeshadrive.theorytest.module.referral.repository;

import com.habeshadrive.theorytest.module.referral.domain.ReferralCommission;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReferralCommissionRepository extends JpaRepository<ReferralCommission, Long> {
    Optional<ReferralCommission> findByPaymentId(Long paymentId);
    boolean existsByLearnerUserIdAndStatusNot(UUID learnerUserId, String status);
    List<ReferralCommission> findByPartnerIdOrderByCreatedAtDesc(Long partnerId);
    List<ReferralCommission> findByStatusOrderByCreatedAtDesc(String status);
    List<ReferralCommission> findByPartnerIdAndStatusOrderByCreatedAtDesc(Long partnerId, String status);
    List<ReferralCommission> findAllByOrderByCreatedAtDesc();
    List<ReferralCommission> findByIdIn(Collection<Long> ids);

    /** The rows to pay out or cancel, locked so two admins cannot settle one commission twice. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM ReferralCommission c WHERE c.id IN :ids")
    List<ReferralCommission> lockByIdIn(@Param("ids") Collection<Long> ids);

    /** Per partner and status: [partnerId, status, count, sum of commission_minor]. */
    @Query("SELECT c.partnerId, c.status, COUNT(c), COALESCE(SUM(c.commissionMinor), 0) FROM ReferralCommission c "
            + "GROUP BY c.partnerId, c.status")
    List<Object[]> totals();

    /** One partner's totals: [partnerId, status, count, sum of commission_minor]. */
    @Query("SELECT c.partnerId, c.status, COUNT(c), COALESCE(SUM(c.commissionMinor), 0) FROM ReferralCommission c "
            + "WHERE c.partnerId = :partnerId GROUP BY c.partnerId, c.status")
    List<Object[]> totalsFor(@Param("partnerId") Long partnerId);
}
