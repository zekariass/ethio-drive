package com.habeshadrive.theorytest.module.user.dto.request;

import jakarta.validation.constraints.NotEmpty;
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
public class CreateUserLanguagesRequest {

    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;

    @NotEmpty(message = "At least one language ID is required")
    private List<Long> languageIds;
}
