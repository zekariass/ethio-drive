package com.habeshadrive.theorytest.module.admin.dto.response;

import com.habeshadrive.theorytest.common.dto.AssetDto;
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
public class TrafficSignAdminResponse {
    private Long id;
    private Long categoryId;
    private String categoryName;
    private String code;
    private Integer sortOrder;
    private String name;
    private String description;
    private Map<String, Map<String, String>> translations;
    private AssetDto signAsset;
    private List<AssetDto> additionalAssets;
    private List<AssetDto> realLifeAssets;
    private Boolean isActive;
    private Instant createdAt;
    private Instant updatedAt;
}
