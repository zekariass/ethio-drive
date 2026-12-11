package com.habeshadrive.theorytest.module.learning.repository;

import com.habeshadrive.theorytest.module.learning.domain.QuestionFlag;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuestionFlagRepository extends JpaRepository<QuestionFlag, Long> {
    
    Optional<QuestionFlag> findByUserIdAndQuestionId(UUID userId, Long questionId);
    
    List<QuestionFlag> findByUserId(UUID userId);
    
    Page<QuestionFlag> findByUserId(UUID userId, Pageable pageable);
    
    @Query("SELECT qf FROM QuestionFlag qf " +
           "JOIN Question q ON qf.questionId = q.id " +
           "WHERE qf.userId = :userId AND q.category.id = :categoryId")
    Page<QuestionFlag> findByUserIdAndCategoryId(
            @Param("userId") UUID userId, 
            @Param("categoryId") Long categoryId, 
            Pageable pageable);
    
    boolean existsByUserIdAndQuestionId(UUID userId, Long questionId);
    
    void deleteByUserIdAndQuestionId(UUID userId, Long questionId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(
        "DELETE FROM QuestionFlag qf WHERE qf.userId = :oldUserId " +
        "AND qf.questionId IN (SELECT qf2.questionId FROM QuestionFlag qf2 WHERE qf2.userId = :newUserId)")
    int deleteConflictingFlags(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                               @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE QuestionFlag qf SET qf.userId = :newUserId WHERE qf.userId = :oldUserId")
    int updateUserIdByUserId(@org.springframework.data.repository.query.Param("oldUserId") UUID oldUserId,
                             @org.springframework.data.repository.query.Param("newUserId") UUID newUserId);
}