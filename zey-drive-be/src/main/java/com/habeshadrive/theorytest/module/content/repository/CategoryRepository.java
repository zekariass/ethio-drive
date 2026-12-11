package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findByJurisdictionId(Long jurisdictionId);

    boolean existsByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);
    Page<Category> findByJurisdictionIdAndActiveTrueAndDeletedAtIsNull(Long jurisdictionId, Pageable pageable);
    List<Category> findByJurisdictionIdAndActiveTrueAndDeletedAtIsNull(Long jurisdictionId);
    List<Category> findByJurisdictionIdAndParentCategoryIsNullAndActiveTrueAndDeletedAtIsNull(Long jurisdictionId);
    List<Category> findByJurisdictionIdAndParentCategoryIsNotNullAndActiveTrueAndDeletedAtIsNull(Long jurisdictionId);
    Optional<Category> findByIdAndDeletedAtIsNull(Long id);
    
    // Count methods
    long countByJurisdictionIdAndDeletedAtIsNull(Long jurisdictionId);
    
    // Find immediate sub-categories
    List<Category> findByParentCategoryIdAndDeletedAtIsNull(Long parentCategoryId);
    List<Category> findByParentCategoryIdAndActiveTrueAndDeletedAtIsNull(Long parentCategoryId);

    Optional<Category> findByCode(String code);

    List<Category> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
}
