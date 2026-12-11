package com.habeshadrive.theorytest.module.subscription.repository;

import com.habeshadrive.theorytest.module.subscription.domain.UserFreeUsage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserFreeUsageRepository extends JpaRepository<UserFreeUsage, Long> {
    
    Optional<UserFreeUsage> findByUserIdAndJurisdictionId(UUID userId, Long jurisdictionId);
    
    Optional<UserFreeUsage> findByUserId(UUID userId);
}
