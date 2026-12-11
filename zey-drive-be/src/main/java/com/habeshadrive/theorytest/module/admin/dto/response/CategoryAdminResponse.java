package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoryAdminResponse {
    private Long id;
    private String code;
    private String name;
    private String description;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private Long parentCategoryId;
    private String parentCategoryName;
    @Builder.Default
    private List<SubCategoryInfo> subCategories = new ArrayList<>();
    private Map<String, Map<String, String>> translations;
    private String icon;
    private Integer displayOrder;
    private Integer sortOrder;
    private Boolean isFree;
    private Boolean isLocked;
    private List<Long> licenceCategoryIds;
    private String iconUrl;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant deletedAt;
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SubCategoryInfo {
        private Long id;
        private String code;
        private String name;
        private Map<String, Map<String, String>> translations;
        private Boolean isFree;
        private Boolean isLocked;
        private String icon;
        private String iconUrl;
        private Integer sortOrder;
        private Boolean active;
        private Instant deletedAt;
    }
}
