package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LicenceCategoryRepository extends JpaRepository<LicenceCategory, Long> {
    
    List<LicenceCategory> findByJurisdictionId(Long jurisdictionId);
    
    Page<LicenceCategory> findByJurisdictionId(Long jurisdictionId, Pageable pageable);
    
    Optional<LicenceCategory> findByJurisdictionIdAndCode(Long jurisdictionId, String code);
    
    boolean existsByJurisdictionIdAndCode(Long jurisdictionId, String code);
    
    boolean existsByJurisdictionIdAndCodeAndIdNot(Long jurisdictionId, String code, Long id);
    
    List<LicenceCategory> findByJurisdictionIdOrderBySortOrderAsc(Long jurisdictionId);

    List<LicenceCategory> findByJurisdictionIdAndActiveTrueOrderBySortOrderAsc(Long jurisdictionId);
    
    // Default licence category methods
    Optional<LicenceCategory> findByJurisdictionIdAndIsDefaultTrue(Long jurisdictionId);
    
    boolean existsByJurisdictionIdAndIsDefaultTrueAndIdNot(Long jurisdictionId, Long id);

    /** The id to filter content by: null (no filter) for "All" and for no category, else the category itself. */
    default Long contentFilter(Long id) {
        return id == null || findById(id).filter(lc -> LicenceCategory.ALL_CODE.equals(lc.getCode())).isPresent() ? null : id;
    }
}
