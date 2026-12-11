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
public class EntitlementAdminResponse {
    private Long id;
    private UUID userId;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private String entitlementType;
    private String type;
    private String provider;
    private String providerRef;
    private String status;
    private Boolean autoRenew;
    private Instant startsAt;
    private Instant expiresAt;
    private Instant createdAt;
    private Instant updatedAt;
}
