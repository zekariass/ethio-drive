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
public class MyRankResponse {
    private JurisdictionInfo jurisdiction;
    private List<RankingInfo> rankings;
    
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
    public static class RankingInfo {
        private String periodType;
        private String periodStart;
        private Integer rank;
        private Integer totalPoints;
        private Integer totalQuestions;
        private Integer correctAnswers;
        private Double accuracyRate;
        private Integer totalParticipants;
    }
}
