package com.habeshadrive.theorytest.module.learning.repository;

import com.habeshadrive.theorytest.module.learning.domain.RevisionAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface RevisionAttemptRepository extends JpaRepository<RevisionAttempt, Long> {
    List<RevisionAttempt> findBySession_Id(UUID sessionId);
    
    List<RevisionAttempt> findBySession_IdOrderByCreatedAtAsc(UUID sessionId);
    
    void deleteBySession_Id(UUID sessionId);
    
    List<RevisionAttempt> findByUserId(UUID userId);
    
    List<RevisionAttempt> findByUserIdAndQuestion_IdOrderByCreatedAtDesc(UUID userId, Long questionId);
    
    int countBySession_IdAndQuestion_Id(UUID sessionId, Long questionId);
    
    int countByUserIdAndQuestion_Id(UUID userId, Long questionId);
    
    @Query("SELECT DISTINCT ra.question.id FROM RevisionAttempt ra WHERE ra.session.id = :sessionId")
    List<Long> findAnsweredQuestionIdsBySessionId(UUID sessionId);
    
    @Query("SELECT DISTINCT ra.question.id FROM RevisionAttempt ra " +
           "WHERE ra.userId = :userId " +
           "AND ra.question.id IN (SELECT q.id FROM Question q WHERE q.category.id = :categoryId) " +
           "AND ra.isCorrect = true")
    List<Long> findCorrectlyAnsweredQuestionIds(
            @Param("userId") UUID userId, 
            @Param("categoryId") Long categoryId);
    
    // Licence category specific queries
    
    List<RevisionAttempt> findByUserIdAndLicenceCategory_Id(UUID userId, Long licenceCategoryId);
    
    @Query("SELECT DISTINCT ra.question.id FROM RevisionAttempt ra " +
           "WHERE ra.userId = :userId " +
           "AND ra.question.id IN (SELECT q.id FROM Question q WHERE q.category.id = :categoryId) " +
           "AND ra.licenceCategory.id = :licenceCategoryId " +
           "AND ra.isCorrect = true")
    List<Long> findCorrectlyAnsweredQuestionIdsByLicenceCategory(
            @Param("userId") UUID userId, 
            @Param("categoryId") Long categoryId,
            @Param("licenceCategoryId") Long licenceCategoryId);
    
    // Category stats queries
    
    @Query("SELECT COUNT(DISTINCT ra.question.id) FROM RevisionAttempt ra " +
           "WHERE ra.userId = :userId " +
           "AND ra.question.id IN (SELECT q.id FROM Question q WHERE q.category.id = :categoryId)")
    long countAttemptedQuestionsByUserAndCategory(
            @Param("userId") UUID userId,
            @Param("categoryId") Long categoryId);
    
    @Query("SELECT COUNT(DISTINCT ra.question.id) FROM RevisionAttempt ra " +
           "WHERE ra.userId = :userId " +
           "AND ra.question.id IN (SELECT q.id FROM Question q WHERE q.category.id = :categoryId) " +
           "AND ra.isCorrect = true")
    long countCorrectQuestionsByUserAndCategory(
            @Param("userId") UUID userId,
            @Param("categoryId") Long categoryId);
    
    @Modifying
    @Query("UPDATE RevisionAttempt a SET a.userId = :newUserId WHERE a.userId = :oldUserId")
    int updateUserIdByUserId(@Param("oldUserId") UUID oldUserId, @Param("newUserId") UUID newUserId);

    java.util.Optional<RevisionAttempt> findByClientEventId(UUID clientEventId);

    java.util.Optional<RevisionAttempt> findFirstByUserIdAndQuestionIdAndSessionId(UUID userId, Long questionId, UUID sessionId);

    /** [topicId, distinct answered, distinct answered correctly at least once] per topic for a user. */
    @Query("SELECT ra.question.category.id, COUNT(DISTINCT ra.question.id), "
            + "COUNT(DISTINCT CASE WHEN ra.isCorrect = true THEN ra.question.id END) "
            + "FROM RevisionAttempt ra WHERE ra.userId = :userId GROUP BY ra.question.category.id")
    List<Object[]> progressByTopic(@Param("userId") UUID userId);
}
