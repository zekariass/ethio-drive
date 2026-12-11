package com.habeshadrive.theorytest.module.admin.dto.response;

import com.habeshadrive.theorytest.common.dto.AssetDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrafficSignCategoryAdminResponse {
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionName;
    private String jurisdictionCode;
    private String code;
    private Integer sortOrder;
    private String name;
    private String description;
    private Map<String, Map<String, String>> translations;
    private AssetDto asset;
    private Boolean isActive;
    private Instant createdAt;
    private Instant updatedAt;
}
