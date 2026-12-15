package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.gateway.PaymentGatewayRegistry;
import com.habeshadrive.theorytest.module.payment.repository.PaymentChannelSettingRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentReceivingAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PaymentSettingsServiceTest {

    private final PaymentGatewayRegistry registry = mock(PaymentGatewayRegistry.class);
    private final PaymentChannelSettingRepository channels = mock(PaymentChannelSettingRepository.class);
    private PaymentSettingsService service;

    @BeforeEach
    void setUp() {
        when(channels.findByJurisdictionIdAndChannel(any(), any())).thenReturn(Optional.empty());
        service = new PaymentSettingsService(new BillingProperties(), channels,
                mock(PaymentReceivingAccountRepository.class), registry);
    }

    @Test
    void onlinePaymentIsOfferedOnlyWhenItsGatewayHasAKey() {
        PaymentMethod arifPay = method("ONLINE_PAYMENT", "ARIFPAY");
        assertThat(service.isOffered(arifPay)).isFalse();

        when(registry.isConfigured("ARIFPAY")).thenReturn(true);
        assertThat(service.isOffered(arifPay)).isTrue();
    }

    @Test
    void directTransferNeedsNoGatewayKey() {
        assertThat(service.isOffered(method("MANUAL_TRANSFER", null))).isTrue();
    }

    private static PaymentMethod method(String channel, String provider) {
        PaymentMethod m = new PaymentMethod();
        m.setJurisdictionId(1L);
        m.setCode("X");
        m.setPaymentChannel(channel);
        m.setProviderCode(provider);
        return m;
    }
}
