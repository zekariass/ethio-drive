package com.habeshadrive.theorytest.module.payment.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** An account to pay into, as learners see it: fields the admin hid are left out. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ReceivingAccountView {
    private Long id;
    private String label;
    private String bankName;
    private String accountHolderName;
    private String accountNumber;
    private String phoneNumber;
    private String note;
}
