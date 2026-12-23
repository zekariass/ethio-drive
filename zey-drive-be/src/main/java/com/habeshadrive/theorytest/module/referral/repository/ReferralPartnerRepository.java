package com.habeshadrive.theorytest.module.referral.repository;

import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ReferralPartnerRepository extends JpaRepository<ReferralPartner, Long> {
    Optional<ReferralPartner> findByCode(String code);
    Optional<ReferralPartner> findByUserId(UUID userId);
    boolean existsByCode(String code);
    List<ReferralPartner> findAllByOrderByCreatedAtDesc();
    List<ReferralPartner> findByStatusOrderByCreatedAtDesc(String status);
}
