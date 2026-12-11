package com.habeshadrive.theorytest.module.auth.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GuestAuthRequest {

    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;

    private List<Long> languageIds;
}
