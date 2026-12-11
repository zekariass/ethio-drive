package com.habeshadrive.theorytest.module.admin.dto.request;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.habeshadrive.theorytest.common.util.StringToMapDeserializer;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateTrafficSignCategoryRequest {

    private String name;

    private String description;

    @JsonDeserialize(using = StringToMapDeserializer.class)
    private Map<String, Object> translations;

    private Boolean isActive;

    /** Stable code; generated when absent on create */
    private String code;

    private Integer sortOrder;
}
