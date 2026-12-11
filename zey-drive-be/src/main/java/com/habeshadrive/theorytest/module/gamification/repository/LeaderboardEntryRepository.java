package com.habeshadrive.theorytest.module.gamification.repository;

import com.habeshadrive.theorytest.module.gamification.domain.LeaderboardEntry;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LeaderboardEntryRepository extends JpaRepository<LeaderboardEntry, Long> {
    
    Optional<LeaderboardEntry> findByUserIdAndJurisdictionIdAndPeriodType(UUID userId, Long jurisdictionId, String periodType);
    
    @Query("SELECT le FROM LeaderboardEntry le " +
           "WHERE le.jurisdiction.id = :jurisdictionId " +
           "AND le.periodType = :periodType " +
           "ORDER BY le.totalPoints DESC, le.avgTimeSeconds ASC, le.helpUsedCount ASC, le.userId ASC")
    List<LeaderboardEntry> findTopNByJurisdictionAndPeriod(
            @Param("jurisdictionId") Long jurisdictionId, 
            @Param("periodType") String periodType, 
            @Param("periodStart") String periodStart,
            Pageable pageable);
    
    @Query("SELECT le FROM LeaderboardEntry le " +
           "WHERE le.userId = :userId " +
           "AND le.jurisdiction.id = :jurisdictionId " +
           "AND le.periodType = :periodType")
    Optional<LeaderboardEntry> findByUserIdAndJurisdictionIdAndPeriodTypeAndPeriodStart(
            @Param("userId") UUID userId,
            @Param("jurisdictionId") Long jurisdictionId,
            @Param("periodType") String periodType,
            @Param("periodStart") String periodStart);
    
    @Query("SELECT COUNT(le) FROM LeaderboardEntry le " +
           "WHERE le.jurisdiction.id = :jurisdictionId " +
           "AND le.periodType = :periodType")
    long countByJurisdictionIdAndPeriodTypeAndPeriodStart(
            @Param("jurisdictionId") Long jurisdictionId,
            @Param("periodType") String periodType,
            @Param("periodStart") String periodStart);
    
    @Query("SELECT COUNT(le) + 1 FROM LeaderboardEntry le " +
           "WHERE le.jurisdiction.id = :jurisdictionId " +
           "AND le.periodType = :periodType " +
           "AND (le.totalPoints > :points OR (le.totalPoints = :points AND le.avgTimeSeconds < :avgTime))")
    long calculateRank(
            @Param("jurisdictionId") Long jurisdictionId, 
            @Param("periodType") String periodType, 
            @Param("points") Integer points, 
            @Param("avgTime") Double avgTime);

    List<LeaderboardEntry> findByUserId(@Param("userId") UUID userId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(
        "DELETE FROM LeaderboardEntry le WHERE le.userId = :oldUserId " +
        "AND CONCAT(le.jurisdiction.id, '-', le.periodType) IN " +
        "(SELECT CONCAT(le2.jurisdiction.id, '-', le2.periodType) FROM LeaderboardEntry le2 WHERE le2.userId = :newUserId)")
    int deleteConflictingEntries(@Param("oldUserId") UUID oldUserId, @Param("newUserId") UUID newUserId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE LeaderboardEntry le SET le.userId = :newUserId WHERE le.userId = :oldUserId")
    int updateUserIdByUserId(@Param("oldUserId") UUID oldUserId, @Param("newUserId") UUID newUserId);
}
