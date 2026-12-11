package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JurisdictionAdminResponse {
    private Long id;
    private String code;
    private String name;
    private Long countryId;
    private String countryCode;
    private String countryName;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
