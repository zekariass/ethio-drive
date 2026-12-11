package com.habeshadrive.theorytest.module.user.dto.response;

import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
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
public class UserLanguageResponse {
    private Long id;
    private UUID userId;
    private Long jurisdictionId;
    private String jurisdictionCode;
    private String jurisdictionName;
    private LanguageResponse language;
    private Instant createdAt;
    private Instant updatedAt;
}
