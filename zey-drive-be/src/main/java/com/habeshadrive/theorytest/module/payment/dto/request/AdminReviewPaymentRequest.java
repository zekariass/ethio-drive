package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.Min;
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

    /**
     * Approve only: what was actually received, in santim, when it differs from the price
     * (for example a flagged amount mismatch). Omit when the full price was received.
     */
    @Min(value = 1, message = "receivedAmountMinor must be positive")
    private Long receivedAmountMinor;
}
