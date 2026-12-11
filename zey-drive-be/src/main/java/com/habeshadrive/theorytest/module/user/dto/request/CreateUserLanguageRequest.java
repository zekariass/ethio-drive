package com.habeshadrive.theorytest.module.user.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateUserLanguageRequest {

    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;

    @NotNull(message = "Language ID is required")
    private Long languageId;
}
