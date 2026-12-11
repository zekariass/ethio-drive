package com.habeshadrive.theorytest.module.auth.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PhoneOtpResponse {
    private String message;
    private int resendCooldownSeconds;
}
