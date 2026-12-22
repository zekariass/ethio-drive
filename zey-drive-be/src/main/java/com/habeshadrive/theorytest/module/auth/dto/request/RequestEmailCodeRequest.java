package com.habeshadrive.theorytest.module.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Step 1 of email sign-in: the address to send a 6-digit code to. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RequestEmailCodeRequest {

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Size(max = 255, message = "Email is too long")
    private String email;
}
