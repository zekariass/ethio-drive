package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.MockTestConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MockTestConfigRepository extends JpaRepository<MockTestConfig, Long> {
    Optional<MockTestConfig> findByJurisdictionIdAndLicenceCategoryId(Long jurisdictionId, Long licenceCategoryId);
    Optional<MockTestConfig> findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(Long jurisdictionId, Long licenceCategoryId);
    List<MockTestConfig> findByJurisdictionId(Long jurisdictionId);
    /** Active configurations of active categories, the default category's first, then by category order. */
    @Query("SELECT c FROM MockTestConfig c JOIN c.licenceCategory lc WHERE c.jurisdiction.id = :jurisdictionId AND c.active = true "
            + "AND lc.active = true ORDER BY CASE WHEN lc.isDefault = true THEN 0 ELSE 1 END, lc.sortOrder, c.id")
    List<MockTestConfig> findActiveDefaultFirst(@Param("jurisdictionId") Long jurisdictionId);

    List<MockTestConfig> findByLicenceCategoryId(Long licenceCategoryId);
    boolean existsByJurisdictionIdAndLicenceCategoryId(Long jurisdictionId, Long licenceCategoryId);
}
