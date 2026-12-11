package com.habeshadrive.theorytest.module.gamification.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.gamification.domain.LeaderboardEntry;
import com.habeshadrive.theorytest.module.gamification.dto.response.LeaderboardResponse;
import com.habeshadrive.theorytest.module.gamification.dto.response.MyRankResponse;
import com.habeshadrive.theorytest.module.gamification.repository.LeaderboardEntryRepository;
import com.habeshadrive.theorytest.module.system.repository.SystemConfigRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class LeaderboardPublicService {
    
    private final LeaderboardEntryRepository leaderboardRepository;
    private final UserJurisdictionRepository userJurisdictionRepository;
    private final UserRepository userRepository;
    private final SystemConfigRepository systemConfigRepository;
    
    /**
     * Get leaderboard for user's active jurisdiction
     */
    public LeaderboardResponse getLeaderboard(UUID userId, String periodType, String periodStart) {
        // Validate period type
        if (!Arrays.asList("daily", "weekly", "monthly", "total").contains(periodType)) {
            throw new BadRequestException("Invalid period type. Must be: daily, weekly, monthly, or total");
        }
        
        // Validate period start for non-total types
        LocalDate periodStartDate = null;
        if (!"total".equals(periodType)) {
            if (periodStart == null || periodStart.isEmpty()) {
                throw new BadRequestException("periodStart is required for " + periodType + " leaderboard");
            }
            try {
                periodStartDate = LocalDate.parse(periodStart, DateTimeFormatter.ISO_DATE);
            } catch (Exception e) {
                throw new BadRequestException("Invalid periodStart format. Use ISO date format (YYYY-MM-DD)");
            }
        }
        
        // Get user's active jurisdiction
        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No active jurisdiction found"));
        
        Long jurisdictionId = activeJurisdiction.getJurisdiction().getId();
        
        // Get top N from config
        int topN = systemConfigRepository.findByConfigKey("TOP_N_LEADERBOARD_RANK")
                .map(config -> Integer.parseInt(config.getConfigValue()))
                .orElse(10);
        
        // Get top users
        List<LeaderboardEntry> topEntries = leaderboardRepository
                .findTopNByJurisdictionAndPeriod(jurisdictionId, periodType, periodStart, 
                        org.springframework.data.domain.PageRequest.of(0, topN));
        
        // Get current user's entry
        Optional<LeaderboardEntry> currentUserEntry = leaderboardRepository
                .findByUserIdAndJurisdictionIdAndPeriodTypeAndPeriodStart(
                        userId, jurisdictionId, periodType, periodStart);
        
        // Get total participants
        long totalParticipants = leaderboardRepository
                .countByJurisdictionIdAndPeriodTypeAndPeriodStart(jurisdictionId, periodType, periodStart);
        
        // Calculate period end
        LocalDate periodEndDate = null;
        if (periodStartDate != null) {
            periodEndDate = switch (periodType) {
                case "daily" -> periodStartDate;
                case "weekly" -> periodStartDate.plusDays(6);
                case "monthly" -> periodStartDate.plusMonths(1).minusDays(1);
                default -> null;
            };
        }
        
        // Build response
        List<LeaderboardResponse.UserRank> topUsers = new ArrayList<>();
        for (int i = 0; i < topEntries.size(); i++) {
            LeaderboardEntry entry = topEntries.get(i);
            User user = userRepository.findByIdAndDeletedAtIsNull(entry.getUserId()).orElse(null);
            topUsers.add(toUserRank(entry, i + 1, user));
        }
        
        // Build current user rank
        LeaderboardResponse.CurrentUserRank currentUserRank = null;
        if (currentUserEntry.isPresent()) {
            LeaderboardEntry entry = currentUserEntry.get();
            User user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            boolean isInTopN = topEntries.stream()
                    .anyMatch(e -> e.getUserId().equals(userId));
            currentUserRank = toCurrentUserRank(entry, user, isInTopN);
        } else {
            // User has no entry yet
            User user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            currentUserRank = LeaderboardResponse.CurrentUserRank.builder()
                    .rank(null)
                    .userId(userId.toString())
                    .fullName(user != null ? user.getFullName() : "Unknown")
                    .totalPoints(0)
                    .totalQuestions(0)
                    .correctAnswers(0)
                    .accuracyRate(0.0)
                    .avgTimeSeconds(0.0)
                    .helpUsedCount(0)
                    .isInTopN(false)
                    .build();
        }
        
        return LeaderboardResponse.builder()
                .jurisdiction(LeaderboardResponse.JurisdictionInfo.builder()
                        .id(activeJurisdiction.getJurisdiction().getId())
                        .code(activeJurisdiction.getJurisdiction().getCode())
                        .name(activeJurisdiction.getJurisdiction().getName())
                        .build())
                .periodType(periodType)
                .periodStart(periodStartDate != null ? periodStartDate.toString() : null)
                .periodEnd(periodEndDate != null ? periodEndDate.toString() : null)
                .topUsers(topUsers)
                .currentUser(currentUserRank)
                .totalParticipants((int) totalParticipants)
                .build();
    }
    
    /**
     * Get current user's rank across all period types
     */
    public MyRankResponse getMyRank(UUID userId) {
        // Get user's active jurisdiction
        UserJurisdiction activeJurisdiction = userJurisdictionRepository
                .findByUserIdAndIsActiveTrue(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No active jurisdiction found"));
        
        Long jurisdictionId = activeJurisdiction.getJurisdiction().getId();
        
        // Calculate current period starts
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.minusDays(today.getDayOfWeek().getValue() - 1);
        LocalDate monthStart = today.withDayOfMonth(1);
        
        List<MyRankResponse.RankingInfo> rankings = new ArrayList<>();
        
        // Daily ranking
        rankings.add(getRankingInfo(userId, jurisdictionId, "daily", today.toString()));
        
        // Weekly ranking
        rankings.add(getRankingInfo(userId, jurisdictionId, "weekly", weekStart.toString()));
        
        // Monthly ranking
        rankings.add(getRankingInfo(userId, jurisdictionId, "monthly", monthStart.toString()));
        
        // Total ranking
        rankings.add(getRankingInfo(userId, jurisdictionId, "total", null));
        
        return MyRankResponse.builder()
                .jurisdiction(MyRankResponse.JurisdictionInfo.builder()
                        .id(activeJurisdiction.getJurisdiction().getId())
                        .code(activeJurisdiction.getJurisdiction().getCode())
                        .name(activeJurisdiction.getJurisdiction().getName())
                        .build())
                .rankings(rankings)
                .build();
    }
    
    // ========== Private Helper Methods ==========
    
    private LeaderboardResponse.UserRank toUserRank(LeaderboardEntry entry, int rank, User user) {
        double accuracyRate = entry.getQuestionsAnswered() > 0 ?
                (entry.getCorrectAnswers() * 100.0) / entry.getQuestionsAnswered() : 0;
        
        return LeaderboardResponse.UserRank.builder()
                .rank(rank)
                .userId(entry.getUserId().toString())
                .fullName(user != null ? user.getFullName() : "Unknown")
                .totalPoints(entry.getTotalPoints())
                .totalQuestions(entry.getQuestionsAnswered())
                .correctAnswers(entry.getCorrectAnswers())
                .accuracyRate(accuracyRate)
                .avgTimeSeconds(entry.getAvgTimeSeconds() != null ? entry.getAvgTimeSeconds() : 0.0)
                .helpUsedCount(entry.getHelpUsedCount() != null ? entry.getHelpUsedCount() : 0)
                .build();
    }
    
    private LeaderboardResponse.CurrentUserRank toCurrentUserRank(
            LeaderboardEntry entry, User user, boolean isInTopN) {
        
        double accuracyRate = entry.getQuestionsAnswered() > 0 ?
                (entry.getCorrectAnswers() * 100.0) / entry.getQuestionsAnswered() : 0;
        
        return LeaderboardResponse.CurrentUserRank.builder()
                .rank(entry.getRank())
                .userId(entry.getUserId().toString())
                .fullName(user != null ? user.getFullName() : "Unknown")
                .totalPoints(entry.getTotalPoints())
                .totalQuestions(entry.getQuestionsAnswered())
                .correctAnswers(entry.getCorrectAnswers())
                .accuracyRate(accuracyRate)
                .avgTimeSeconds(entry.getAvgTimeSeconds() != null ? entry.getAvgTimeSeconds() : 0.0)
                .helpUsedCount(entry.getHelpUsedCount() != null ? entry.getHelpUsedCount() : 0)
                .isInTopN(isInTopN)
                .build();
    }
    
    private MyRankResponse.RankingInfo getRankingInfo(
            UUID userId, Long jurisdictionId, String periodType, String periodStart) {
        
        Optional<LeaderboardEntry> entry = leaderboardRepository
                .findByUserIdAndJurisdictionIdAndPeriodTypeAndPeriodStart(
                        userId, jurisdictionId, periodType, periodStart);
        
        long totalParticipants = leaderboardRepository
                .countByJurisdictionIdAndPeriodTypeAndPeriodStart(jurisdictionId, periodType, periodStart);
        
        if (entry.isPresent()) {
            LeaderboardEntry e = entry.get();
            double accuracyRate = e.getQuestionsAnswered() > 0 ?
                    (e.getCorrectAnswers() * 100.0) / e.getQuestionsAnswered() : 0;
            
            return MyRankResponse.RankingInfo.builder()
                    .periodType(periodType)
                    .periodStart(periodStart)
                    .rank(e.getRank())
                    .totalPoints(e.getTotalPoints())
                    .totalQuestions(e.getQuestionsAnswered())
                    .correctAnswers(e.getCorrectAnswers())
                    .accuracyRate(accuracyRate)
                    .totalParticipants((int) totalParticipants)
                    .build();
        } else {
            return MyRankResponse.RankingInfo.builder()
                    .periodType(periodType)
                    .periodStart(periodStart)
                    .rank(null)
                    .totalPoints(0)
                    .totalQuestions(0)
                    .correctAnswers(0)
                    .accuracyRate(0.0)
                    .totalParticipants((int) totalParticipants)
                    .build();
        }
    }
}
