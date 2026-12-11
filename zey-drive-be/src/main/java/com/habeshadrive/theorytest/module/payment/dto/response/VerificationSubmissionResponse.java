package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VerificationSubmissionResponse {
    private Long paymentId;
    private String paymentReference;
    private String status;
    private String paymentChannel;
    private String paymentMethodCode;
    private String paymentMethodDisplayName;
    private Long amountMinor;
    private String currency;
    private String verificationMode;
    private Instant submittedAt;
    private String message;
    private String failureReason;
}
