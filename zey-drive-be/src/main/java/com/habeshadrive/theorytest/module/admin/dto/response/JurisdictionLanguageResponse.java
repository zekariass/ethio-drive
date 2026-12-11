package com.habeshadrive.theorytest.module.admin.dto.response;

import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JurisdictionLanguageResponse {
    private Long id;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private LanguageResponse language;
    private Boolean isPrimary;
    private Boolean isActive;
    private Boolean isPublic;
    private Instant createdAt;
    private Instant updatedAt;
}
