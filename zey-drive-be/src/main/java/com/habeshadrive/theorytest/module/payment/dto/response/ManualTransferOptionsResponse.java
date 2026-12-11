package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ManualTransferOptionsResponse {
    private List<PaymentMethodResponse> paymentMethods;
    private List<SubscriptionPackageResponse> subscriptionPackages;
}
