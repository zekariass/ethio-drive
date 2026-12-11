package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateMockTestConfigRequest {

    private Long licenceCategoryId;

    @Min(value = 1, message = "Total questions must be at least 1")
    @Max(value = 200, message = "Total questions cannot exceed 200")
    private Integer totalQuestions;

    @Min(value = 1, message = "Duration must be at least 1 minute")
    @Max(value = 300, message = "Duration cannot exceed 300 minutes")
    private Integer durationMinutes;

    /** derived; ignored on input */
    private Integer passPercentage;

    @Min(value = 1, message = "Pass mark must be at least 1")
    private Integer passMark;

    /** {"<level-1 topic id>": weight}; empty or null = weight by eligible question count (CONTRACT §5). */
    private java.util.Map<String, Integer> topicWeights;

    @Min(value = 0, message = "avoidRecentSessions cannot be negative")
    private Integer avoidRecentSessions;

    private Boolean active;
}
