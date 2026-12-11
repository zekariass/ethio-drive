package com.habeshadrive.theorytest.module.admin.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExplanationAdminResponse {
    private Long id;
    private Long questionId;
    private String text;
    private Map<String, Map<String, String>> translations;
    private List<Map<String, Object>> assets; // List of asset metadata maps
    private Instant createdAt;
    private Instant updatedAt;
    private Instant deletedAt;
}
