package com.habeshadrive.theorytest.module.auth.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Answer to "send me a code". {@code method} is "code" (a code was emailed) or
 * "password" (a store-review account: nothing is sent, the client asks for the password
 * and signs in with POST /auth/login).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmailCodeResponse {
    public static final String METHOD_CODE = "code";
    public static final String METHOD_PASSWORD = "password";

    private String method;
    private String message;
    private int resendCooldownSeconds;
}
