package com.habeshadrive.theorytest.module.subscription.repository;

import com.habeshadrive.theorytest.module.subscription.domain.FreeUsageConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface FreeUsageConfigRepository extends JpaRepository<FreeUsageConfig, Long> {
    
    Optional<FreeUsageConfig> findByJurisdictionId(Long jurisdictionId);
}
