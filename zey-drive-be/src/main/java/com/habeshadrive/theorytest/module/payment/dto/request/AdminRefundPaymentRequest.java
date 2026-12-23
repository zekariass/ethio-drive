package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Back office → Payments → Refund. The money itself is sent back by hand; this keeps the records right. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminRefundPaymentRequest {

    @NotBlank(message = "Give the reason for the refund")
    @Size(max = 1000, message = "The reason is at most 1000 characters")
    private String reason;

    /** The transaction number of the money sent back (Telebirr, bank or ArifPay), if any. */
    @Size(max = 100, message = "The reference is at most 100 characters")
    private String refundReference;
}
