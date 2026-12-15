package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MockTestAdminResponse {
    private Long id;
    private UUID userId;
    private String userEmail;
    private String userPhone;
    private String userName;
    private JurisdictionInfo jurisdiction;
    private LicenceCategoryInfo licenceCategory;
    private String status;
    private Integer totalQuestions;
    private Integer questionsAnswered;
    private Integer correctAnswers;
    private Integer totalScore;
    private Integer passingScore;
    private Boolean passed;
    private Integer totalTimeSeconds;
    private Instant startedAt;
    private Instant completedAt;
    private Instant abandonedAt;
    private Instant expiresAt;
    private Instant createdAt;
    private Instant updatedAt;
    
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
    public static class LicenceCategoryInfo {
        private Long id;
        private String code;
        private String name;
    }
}
