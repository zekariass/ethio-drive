package com.habeshadrive.theorytest.module.system.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SystemConfigResponse {
    private Long id;
    private Long jurisdictionId;
    private String name;
    private String value;
    private Instant createdAt;
    private Instant updatedAt;
}