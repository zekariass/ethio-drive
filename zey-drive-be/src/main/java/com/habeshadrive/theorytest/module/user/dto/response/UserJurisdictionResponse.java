package com.habeshadrive.theorytest.module.user.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserJurisdictionResponse {
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private String countryCode;
    private Boolean isActive;
    private List<LanguageInfo> languages;
    private Instant createdAt;
    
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
    }
}