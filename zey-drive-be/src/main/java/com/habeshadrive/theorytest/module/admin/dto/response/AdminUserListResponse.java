package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserListResponse {
    private UUID id;
    private String email;
    private String phoneNumber;
    private Boolean isGuest;
    private String fullName;
    private String role;
    private ActiveJurisdictionInfo activeJurisdiction;
    private Boolean hasActiveSubscription;
    private Boolean emailVerified;
    private Boolean isActive;
    private Instant createdAt;
    private Instant lastLoginAt;
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActiveJurisdictionInfo {
        private Long id;
        private String code;
        private String name;
    }
}
