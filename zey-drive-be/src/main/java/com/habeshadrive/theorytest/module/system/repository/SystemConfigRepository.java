package com.habeshadrive.theorytest.module.system.repository;

import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SystemConfigRepository extends JpaRepository<SystemConfig, Long> {
    // New jurisdiction-based methods
    List<SystemConfig> findByJurisdiction_Id(Long jurisdictionId);
    Optional<SystemConfig> findByJurisdiction_IdAndName(Long jurisdictionId, String name);
    
    // Legacy methods for backward compatibility (deprecated)
    @Deprecated
    default Optional<SystemConfig> findByConfigKey(String configKey) {
        // This is a temporary bridge - in production, migrate all calls to jurisdiction-based methods
        return findAll().stream()
                .filter(c -> configKey.equals(c.getName()))
                .findFirst();
    }
}
