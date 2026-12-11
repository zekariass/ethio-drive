package com.habeshadrive.theorytest.module.compliance.repository;

import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JurisdictionLanguageRepository extends JpaRepository<JurisdictionLanguage, Long> {
    List<JurisdictionLanguage> findByJurisdictionId(Long jurisdictionId);
    List<JurisdictionLanguage> findByJurisdictionIdAndIsActiveTrue(Long jurisdictionId);
    List<JurisdictionLanguage> findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(Long jurisdictionId);
    Optional<JurisdictionLanguage> findByJurisdictionIdAndLanguageId(Long jurisdictionId, Long languageId);
    Optional<JurisdictionLanguage> findByJurisdictionIdAndIsPrimaryTrue(Long jurisdictionId);
    boolean existsByJurisdictionIdAndLanguageId(Long jurisdictionId, Long languageId);
    
    @Query("SELECT jl FROM JurisdictionLanguage jl WHERE jl.jurisdiction.id = :jurisdictionId AND jl.isPrimary = true")
    Optional<JurisdictionLanguage> findPrimaryLanguageByJurisdictionId(@Param("jurisdictionId") Long jurisdictionId);
    
    @Query("SELECT COUNT(jl) FROM JurisdictionLanguage jl WHERE jl.jurisdiction.id = :jurisdictionId AND jl.isPrimary = true")
    long countPrimaryLanguagesByJurisdictionId(@Param("jurisdictionId") Long jurisdictionId);
    
    long countByLanguageId(Long languageId);
    
    Page<JurisdictionLanguage> findByJurisdictionId(Long jurisdictionId, Pageable pageable);
}
