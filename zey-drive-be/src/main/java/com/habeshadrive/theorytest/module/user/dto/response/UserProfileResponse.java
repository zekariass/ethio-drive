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
public class UserProfileResponse {
    private String id;
    private String email;
    private String fullName;
    private String role;
    private Boolean emailVerified;
    private JurisdictionInfo activeJurisdiction;
    private List<UserLanguageInfo> userLanguages;
    private SubscriptionInfo subscription;
    private Instant createdAt;
    private Instant updatedAt;
    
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
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SubscriptionInfo {
        private Boolean isActive;
        private String type;
        private String status;
        private String provider;
        private Instant expiresAt;
        private Instant currentPeriodEnd;
        private Boolean autoRenew;
    }
}