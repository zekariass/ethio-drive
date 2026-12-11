package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConfirmationHistory {

    private Boolean confirmedBefore;
    private Boolean isFirstConfirmation;
    private Integer confirmationCount;

    public boolean indicatesPriorConfirmation() {
        if (Boolean.TRUE.equals(confirmedBefore)) return true;
        if (Boolean.FALSE.equals(isFirstConfirmation)) return true;
        return confirmationCount != null && confirmationCount > 1;
    }
}
