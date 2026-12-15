package com.habeshadrive.theorytest.module.payment.gateway;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/** Looks up the online gateway adapter for a payment method's provider code (ARIFPAY, CHAPA). */
@Component
public class PaymentGatewayRegistry {

    private final List<OnlinePaymentGatewayAdapter> adapters;

    public PaymentGatewayRegistry(List<OnlinePaymentGatewayAdapter> adapters) {
        this.adapters = adapters;
    }

    public Optional<OnlinePaymentGatewayAdapter> find(String providerCode) {
        if (providerCode == null) return Optional.empty();
        String code = providerCode.trim().toUpperCase(Locale.ROOT);
        return adapters.stream().filter(a -> a.getProviderCode().equalsIgnoreCase(code)).findFirst();
    }

    public boolean isConfigured(String providerCode) {
        return find(providerCode).map(OnlinePaymentGatewayAdapter::isConfigured).orElse(false);
    }
}
