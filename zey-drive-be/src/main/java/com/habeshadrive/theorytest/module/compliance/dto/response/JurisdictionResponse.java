package com.habeshadrive.theorytest.module.compliance.dto.response;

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
public class JurisdictionResponse {
    private Long id;
    private String code;
    private String name;
    private CountryInfo country;
    private String regionCode;
    private Boolean active;
    private Integer categoryCount;
    private Integer questionCount;
    private List<LanguageInfo> languages;
    private Instant createdAt;
    private Instant updatedAt;
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CountryInfo {
        private Long id;
        private String code;
        private String name;
    }
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LanguageInfo {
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
        private Boolean isPrimary;
        private Boolean isActive;
        private Boolean isPublic;
    }
}
