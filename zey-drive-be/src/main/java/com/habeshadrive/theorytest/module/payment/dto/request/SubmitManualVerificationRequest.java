package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitManualVerificationRequest {

    private String submissionKey;

    @NotBlank(message = "Reference number is required")
    private String reference;

    private String accountSuffix;

    private String phoneNumber;

    private Map<String, Object> additionalFields;
}
