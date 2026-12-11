package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminReviewPaymentRequest {

    @NotNull(message = "Payment ID is required")
    private Long paymentId;

    private String reviewNote;
}
