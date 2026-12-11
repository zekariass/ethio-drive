package com.habeshadrive.theorytest.module.gamification.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeaderboardResponse {
    private JurisdictionInfo jurisdiction;
    private String periodType;
    private String periodStart;
    private String periodEnd;
    private List<UserRank> topUsers;
    private CurrentUserRank currentUser;
    private Integer totalParticipants;
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JurisdictionInfo {
        private Long id;
        private String code;
        private String name;
    }
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserRank {
        private Integer rank;
        private String userId;
        private String fullName;
        private Integer totalPoints;
        private Integer totalQuestions;
        private Integer correctAnswers;
        private Double accuracyRate;
        private Double avgTimeSeconds;
        private Integer helpUsedCount;
    }
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CurrentUserRank {
        private Integer rank;
        private String userId;
        private String fullName;
        private Integer totalPoints;
        private Integer totalQuestions;
        private Integer correctAnswers;
        private Double accuracyRate;
        private Double avgTimeSeconds;
        private Integer helpUsedCount;
        private Boolean isInTopN;
    }
}