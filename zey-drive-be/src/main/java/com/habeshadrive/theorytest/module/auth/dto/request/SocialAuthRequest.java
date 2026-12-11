package com.habeshadrive.theorytest.module.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SocialAuthRequest {

    @NotBlank(message = "ID token is required")
    private String idToken;

    private Long jurisdictionId;

    private List<Long> languageIds;
}
