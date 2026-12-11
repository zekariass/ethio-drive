package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateCategoryRequest {

    private String name;

    private Long jurisdictionId;

    private Long parentCategoryId;

    private String description;

    private Map<String, Object> translations;

    private String icon;

    private Integer displayOrder;

    private Boolean isLocked;

    private String iconUrl;

    private Boolean active;

    /** Stable topic code, e.g. "road-signs"; generated when absent on create */
    private String code;

    private Boolean isFree;

    /** Alias of displayOrder */
    private Integer sortOrder;

    /** Licence categories this topic applies to (category_licence_categories); null = unchanged */
    private java.util.List<Long> licenceCategoryIds;
}
