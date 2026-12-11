package com.habeshadrive.theorytest.module.auth.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {
    private UUID userId;
    private String email;
    private String fullName;
    private String role;
    private String authProvider;
    private boolean guest;
    private boolean emailVerified;
    private Long activeJurisdictionId;
    private JurisdictionInfo activeJurisdiction;
    private List<UserLanguageInfo> userLanguages;
    private String accessToken;
    private String refreshToken;
    private String message;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JurisdictionInfo {
        private Long id;
        private String code;
        private String name;
        private CountryInfo country;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CountryInfo {
        private Long id;
        private String code;
        private String name;
        private String flagUrl;
        private String mainLanguageCode;
    }
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserLanguageInfo {
        private Long id;
        private Long jurisdictionId;
        private String jurisdictionCode;
        private LanguageInfo language;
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
    }
}
