package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserDetailResponse {
    private UUID id;
    private String email;
    private String fullName;
    private String role;
    private Boolean active;
    private Boolean emailVerified;
    private String phoneNumber;
    private LocalDate dateOfBirth;
    private String preferredLanguage;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant lastLoginAt;
    private Instant deactivatedAt;
}
