package com.habeshadrive.theorytest.module.content.repository;

import com.habeshadrive.theorytest.module.content.domain.ContentChange;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ContentChangeRepository extends JpaRepository<ContentChange, Long> {

    long countByNeedsReviewTrueAndReviewedAtIsNull();

    Page<ContentChange> findByNeedsReviewTrueAndReviewedAtIsNullOrderByChangedAtDesc(Pageable pageable);

    Page<ContentChange> findAllByOrderByChangedAtDesc(Pageable pageable);

    Page<ContentChange> findByEntityTypeOrderByChangedAtDesc(String entityType, Pageable pageable);

    List<ContentChange> findTop20ByEntityTypeAndEntityIdOrderByChangedAtDesc(String entityType, Long entityId);

    List<ContentChange> findByEntityTypeAndEntityIdAndNeedsReviewTrueAndReviewedAtIsNull(String entityType, Long entityId);

    /** Every change of the given item types, newest first (ties by id), for the import's back-office check. */
    List<ContentChange> findByEntityTypeInOrderByChangedAtDescIdDesc(Collection<String> entityTypes);
}
