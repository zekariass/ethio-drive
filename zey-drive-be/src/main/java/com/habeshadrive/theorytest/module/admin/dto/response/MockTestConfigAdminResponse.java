package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MockTestConfigAdminResponse {
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionName;
    private String jurisdictionCode;
    private Long licenceCategoryId;
    private String licenceCategoryCode;
    private String licenceCategoryName;
    private Integer totalQuestions;
    private Integer durationMinutes;
    private Integer passPercentage;
    private Integer passMark;
    private java.util.Map<String, Integer> topicWeights;
    private Integer avoidRecentSessions;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
