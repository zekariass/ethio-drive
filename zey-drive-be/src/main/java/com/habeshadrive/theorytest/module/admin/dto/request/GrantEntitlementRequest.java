package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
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
public class GrantEntitlementRequest {
    
    @NotNull(message = "User ID is required")
    private UUID userId;
    
    @NotBlank(message = "Entitlement type is required")
    private String type; // subscription | lifetime
    
    @NotNull(message = "Start date is required")
    private Instant startsAt;
    
    private Instant expiresAt; // nullable for lifetime
    
    private String reason; // admin note for manual grants
}
