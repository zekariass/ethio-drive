package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.TrafficSignCategory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TrafficSignCategoryRepository extends JpaRepository<TrafficSignCategory, Long> {
    Page<TrafficSignCategory> findByDeletedAtIsNull(Pageable pageable);
    List<TrafficSignCategory> findByJurisdictionIdAndDeletedAtIsNull(Long jurisdictionId);
    List<TrafficSignCategory> findByJurisdictionIdAndIsActiveTrueAndDeletedAtIsNull(Long jurisdictionId);
    Optional<TrafficSignCategory> findByIdAndDeletedAtIsNull(Long id);
    boolean existsByCode(String code);
    boolean existsByCodeAndIdNot(String code, Long id);

    Optional<TrafficSignCategory> findByCode(String code);

    List<TrafficSignCategory> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
}
