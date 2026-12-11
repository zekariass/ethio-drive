package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateLanguageRequest {
    private String name;
    private String nativeName;
    private Boolean isUiEnabled;
    /** Turn on once coverage is sufficient: packs are then built for this language. */
    private Boolean isContentEnabled;
    private Integer sortOrder;
}
