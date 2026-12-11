package com.habeshadrive.theorytest.module.compliance.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LanguageResponse {
    private Long id;
    private String code;
    private String name;
    /** name in its own script, e.g. አማርኛ */
    private String nativeName;
    /** @deprecated same as nativeName, kept for older clients */
    private String displayName;
    private Boolean isSource;
    private Boolean isUiEnabled;
    private Boolean isContentEnabled;
    private Integer sortOrder;
    private Instant deletedAt;
    private Instant createdAt;
    private Instant updatedAt;
}
