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
public class LicenceCategoryDetailResponse {
    
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private String code;
    private String name;
    private String description;
    private Map<String, Map<String, String>> translations;
    private Boolean isDefault;
    private Integer sortOrder;
    private Boolean active;
    private List<Long> questionIds;
    private Integer questionCount;
    private Instant createdAt;
    private Instant updatedAt;
}
