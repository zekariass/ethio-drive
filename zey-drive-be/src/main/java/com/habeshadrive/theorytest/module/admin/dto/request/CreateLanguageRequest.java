package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateLanguageRequest {

    /** BCP-47 code, e.g. am, om, ti, en */
    @NotBlank(message = "Language code is required")
    @Size(min = 2, max = 10, message = "Language code must be 2 to 10 characters")
    private String code;

    /** English name, e.g. Amharic */
    @NotBlank(message = "Language name is required")
    private String name;

    /** Name in its own script, e.g. አማርኛ */
    @NotBlank(message = "Native name is required")
    private String nativeName;

    private Boolean isUiEnabled;
    private Boolean isContentEnabled;
    private Integer sortOrder;
}
