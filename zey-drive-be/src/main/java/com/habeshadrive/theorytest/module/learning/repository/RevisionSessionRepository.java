package com.habeshadrive.theorytest.module.learning.repository;

import com.habeshadrive.theorytest.module.learning.domain.RevisionSession;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RevisionSessionRepository extends JpaRepository<RevisionSession, UUID> {
    Page<RevisionSession> findByUserId(UUID userId, Pageable pageable);
    
    boolean existsByUserIdAndCategoryIdAndIsCompleteFalse(
            UUID userId, Long categoryId);
    
    boolean existsByUserIdAndCategoryIdAndLicenceCategoryIdAndIsCompleteFalse(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    List<RevisionSession> findByUserIdAndCategoryIdAndLicenceCategoryIdAndIsCompleteFalse(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    List<RevisionSession> findTop5ByUserIdOrderByCreatedAtDesc(UUID userId);
    
    List<RevisionSession> findTop5ByUserIdAndLicenceCategoryIdOrderByCreatedAtDesc(
            UUID userId, Long licenceCategoryId);
    
    // Find latest session with specific filters
    Optional<RevisionSession> findFirstByUserIdAndCategoryIdOrderByCreatedAtDesc(
            UUID userId, Long categoryId);
    
    Optional<RevisionSession> findFirstByUserIdAndCategoryIdAndLicenceCategoryIdOrderByCreatedAtDesc(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    // Delete sessions for restart scenario
    void deleteByUserIdAndCategoryId(UUID userId, Long categoryId);
    
    void deleteByUserIdAndCategoryIdAndLicenceCategoryId(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    // Find first session (for Case 5b)
    Optional<RevisionSession> findFirstByUserIdAndCategoryIdOrderByCreatedAtAsc(
            UUID userId, Long categoryId);
    
    Optional<RevisionSession> findFirstByUserIdAndCategoryIdAndLicenceCategoryIdOrderByCreatedAtAsc(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    // Find all sessions sorted by created_at ascending
    List<RevisionSession> findByUserIdAndCategoryIdOrderByCreatedAtAsc(
            UUID userId, Long categoryId);
    
    List<RevisionSession> findByUserIdAndCategoryIdAndLicenceCategoryIdOrderByCreatedAtAsc(
            UUID userId, Long categoryId, Long licenceCategoryId);
    
    // Find completed sessions sorted by ID descending
    List<RevisionSession> findByUserIdAndCategoryIdAndIsCompleteTrueOrderByIdDesc(
            UUID userId, Long categoryId);
    
    List<RevisionSession> findByUserIdAndCategoryIdAndLicenceCategoryIdAndIsCompleteTrueOrderByIdDesc(
            UUID userId, Long categoryId, Long licenceCategoryId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE RevisionSession s SET s.userId = :newUserId WHERE s.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}
