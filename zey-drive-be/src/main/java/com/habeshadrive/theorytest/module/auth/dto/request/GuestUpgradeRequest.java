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
public class GuestUpgradeRequest {

    @NotBlank(message = "Provider is required (google, apple, or email)")
    private String provider;

    private String idToken;

    private String email;

    private String password;

    private String fullName;

    private Long jurisdictionId;

    private List<Long> languageIds;
}
