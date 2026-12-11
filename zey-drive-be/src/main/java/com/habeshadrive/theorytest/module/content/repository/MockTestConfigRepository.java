package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.MockTestConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MockTestConfigRepository extends JpaRepository<MockTestConfig, Long> {
    Optional<MockTestConfig> findByJurisdictionIdAndLicenceCategoryId(Long jurisdictionId, Long licenceCategoryId);
    Optional<MockTestConfig> findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(Long jurisdictionId, Long licenceCategoryId);
    List<MockTestConfig> findByJurisdictionId(Long jurisdictionId);
    List<MockTestConfig> findByLicenceCategoryId(Long licenceCategoryId);
    boolean existsByJurisdictionIdAndLicenceCategoryId(Long jurisdictionId, Long licenceCategoryId);
}
