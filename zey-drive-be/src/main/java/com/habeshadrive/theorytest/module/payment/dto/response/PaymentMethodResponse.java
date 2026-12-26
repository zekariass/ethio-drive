package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentMethodResponse {
    private Long id;
    private String code;
    private String displayName;
    private String paymentChannel;
    private Integer displayOrder;
    private String paymentInstructions;
    private List<Map<String, Object>> verificationParams;
    /** TELEBIRR | CBE | …: tells the apps which receipt formats to expect. */
    private String verificationRail;
    /** Where to send the money (only the fields the admin chose to show). */
    private List<ReceivingAccountView> receivingAccounts;
    private Boolean supportsOnlineVerification;
    private Boolean supportsManualReview;
}
