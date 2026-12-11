package com.habeshadrive.theorytest.module.compliance.dto.response;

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
public class CountryResponse {
    private Long id;
    private String countryCode;
    private String name;
    private Boolean active;
    private Integer jurisdictionCount;
    private Instant createdAt;
    private Instant updatedAt;
}
