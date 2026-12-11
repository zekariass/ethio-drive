package com.habeshadrive.theorytest.module.admin.dto.request;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.habeshadrive.theorytest.common.util.StringToMapDeserializer;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateTrafficSignRequest {

    @NotNull(message = "Category ID is required")
    private Long categoryId;

    private String description;

    @JsonDeserialize(using = StringToMapDeserializer.class)
    private Map<String, Object> translations;

    private Boolean isActive;

    /** Amharic (source) sign name (optional) */
    private String name;

    /** Stable code; generated when absent on create */
    private String code;

    private Integer sortOrder;
}
