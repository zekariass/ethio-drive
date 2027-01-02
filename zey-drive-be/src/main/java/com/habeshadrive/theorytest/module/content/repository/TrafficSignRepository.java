package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.TrafficSign;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TrafficSignRepository extends JpaRepository<TrafficSign, Long> {
    Page<TrafficSign> findByDeletedAtIsNull(Pageable pageable);
    List<TrafficSign> findByCategoryIdAndDeletedAtIsNull(Long categoryId);
    Page<TrafficSign> findByCategoryIdAndIsActiveTrueAndDeletedAtIsNull(Long categoryId, Pageable pageable);
    Optional<TrafficSign> findByIdAndDeletedAtIsNull(Long id);

    Optional<TrafficSign> findByCode(String code);

    List<TrafficSign> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();

    List<TrafficSign> findBySectionIdAndDeletedAtIsNull(Long sectionId);

    long countByApprovalAndDeletedAtIsNull(String approval);

    @org.springframework.data.jpa.repository.Query("SELECT s.section.id, count(s) FROM TrafficSign s WHERE s.deletedAt IS NULL AND s.isActive = TRUE AND s.section IS NOT NULL GROUP BY s.section.id")
    List<Object[]> countActiveBySection();
}
