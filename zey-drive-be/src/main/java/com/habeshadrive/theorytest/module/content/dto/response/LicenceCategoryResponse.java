package com.habeshadrive.theorytest.module.content.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LicenceCategoryResponse {
    
    private Long id;
    private String code;
    private String name;
    private String description;
    /** true when the requested language was missing and Amharic is shown (CONTRACT §1) */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Boolean fallback;
    private Integer sortOrder;
    private Boolean isDefault;
    private String localIconUrl;
    private Integer questionCount;
}
