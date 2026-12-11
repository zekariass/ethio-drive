package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuestionAdminResponse {
    private Long id;
    private Long categoryId;
    private String categoryName;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private String code;
    private String question;
    private Map<String, Map<String, String>> translations;
    private String status;
    private String questionType;
    private Integer difficulty;
    private Boolean shuffleOptions;
    private String sourceRef;
    private List<Map<String, Object>> assets;
    private Boolean active;
    private List<OptionResponse> options;
    private List<LicenceCategoryInfo> licenceCategories;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant deletedAt;
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OptionResponse {
        private Long id;
        private String text;
        private Map<String, Map<String, String>> translations;
        private List<Map<String, Object>> assets;
        private Boolean isCorrect;
        private Integer position;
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
