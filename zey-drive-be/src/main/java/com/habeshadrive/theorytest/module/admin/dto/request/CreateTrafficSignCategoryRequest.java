package com.habeshadrive.theorytest.module.admin.dto.request;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.habeshadrive.theorytest.common.util.StringToMapDeserializer;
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
public class CreateTrafficSignCategoryRequest {

    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;

    /** Amharic (source) name; may instead be given as translations.am.name */
    private String name;

    private String description;

    @JsonDeserialize(using = StringToMapDeserializer.class)
    private Map<String, Object> translations;

    private Boolean isActive;

    /** Stable code; generated when absent on create */
    private String code;

    private Integer sortOrder;
}
