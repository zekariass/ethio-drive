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
public class UpdateLicenceCategoryRequest {
    
    private String code;
    
    private String name;
    
    private String description;
    
    /** {"am": {"name": "...", "description": "..."}, "om": {...}} */
    private Map<String, Object> translations;

    private Integer sortOrder;

    private Boolean active;
    
    private Boolean isDefault;
}
