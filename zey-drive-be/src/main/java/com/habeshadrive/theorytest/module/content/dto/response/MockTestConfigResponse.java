package com.habeshadrive.theorytest.module.content.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MockTestConfigResponse {
    private Long id;
    private Long jurisdictionId;
    private Long licenceCategoryId;
    private Integer totalQuestions;
    private Integer durationMinutes;
    private Integer passPercentage;
    private Integer passMark;
    private Integer freeMockTests;
    private Integer mockTestsTaken;
}
