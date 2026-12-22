package com.habeshadrive.theorytest.module.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Step 2 of email sign-in: the address and the 6-digit code from the email. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VerifyEmailCodeRequest {

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Size(max = 255, message = "Email is too long")
    private String email;

    @NotBlank(message = "Code is required")
    @Pattern(regexp = "\\s*\\d{6}\\s*", message = "Code must be 6 digits")
    private String code;

    /** For a new account; defaults to Ethiopia. */
    private Long jurisdictionId;

    /** For a new account; empty = every public language of the jurisdiction. */
    private java.util.List<Long> languageIds;
}
