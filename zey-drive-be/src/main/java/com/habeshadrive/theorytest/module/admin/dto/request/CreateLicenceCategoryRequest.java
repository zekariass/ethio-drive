package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateLicenceCategoryRequest {
    
    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;
    
    @NotBlank(message = "Code is required")
    private String code;
    
    /** Amharic (source) name; may instead be given as translations.am.name */
    private String name;
    
    private String description;
    
    /** {"am": {"name": "...", "description": "..."}, "om": {...}} */
    private Map<String, Object> translations;

    private Integer sortOrder;

    private Boolean active;
    
    @Builder.Default
    private Boolean isDefault = false;
}
