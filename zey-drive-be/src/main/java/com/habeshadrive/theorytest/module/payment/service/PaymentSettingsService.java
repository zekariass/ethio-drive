package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.PaymentChannelSetting;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentReceivingAccount;
import com.habeshadrive.theorytest.module.payment.dto.response.ReceivingAccountView;
import com.habeshadrive.theorytest.module.payment.gateway.PaymentGatewayRegistry;
import com.habeshadrive.theorytest.module.payment.repository.PaymentChannelSettingRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentReceivingAccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Payment-mode switches and receiving accounts, as the public billing API uses them.
 * A mode is on only when the backend config AND the database both allow it.
 */
@Service
@RequiredArgsConstructor
public class PaymentSettingsService {

    private final BillingProperties billingProperties;
    private final PaymentChannelSettingRepository channelSettingRepository;
    private final PaymentReceivingAccountRepository receivingAccountRepository;
    private final PaymentGatewayRegistry gatewayRegistry;

    /** Backend-level switch (app.billing.channels.*). */
    public boolean isChannelEnabledInConfig(String channel) {
        BillingProperties.Channels c = billingProperties.getChannels();
        if (PaymentChannelSetting.ONLINE.equals(channel)) return c.isOnlineEnabled();
        if (PaymentChannelSetting.MANUAL.equals(channel)) return c.isManualEnabled();
        return false;
    }

    /** Database switch; a missing row counts as enabled. */
    @Transactional(readOnly = true)
    public boolean isChannelEnabledInDb(Long jurisdictionId, String channel) {
        if (jurisdictionId == null) return true;
        return channelSettingRepository.findByJurisdictionIdAndChannel(jurisdictionId, channel)
                .map(PaymentChannelSetting::getIsEnabled)
                .orElse(true);
    }

    public boolean isChannelEnabled(Long jurisdictionId, String channel) {
        return isChannelEnabledInConfig(channel) && isChannelEnabledInDb(jurisdictionId, channel);
    }

    /**
     * Whether learners can pay with this method: its channel is on, an online gateway has its keys, and a direct
     * transfer has a real account to pay into. Otherwise the app offers it and the learner cannot complete it.
     */
    public boolean isOffered(PaymentMethod method) {
        return isChannelEnabled(method.getJurisdictionId(), method.getPaymentChannel())
                && isGatewayReady(method) && hasAccountToPayInto(method);
    }

    /** Direct transfer needs an active, non-placeholder receiving account; online methods need none. */
    public boolean hasAccountToPayInto(PaymentMethod method) {
        return !PaymentChannelSetting.MANUAL.equals(method.getPaymentChannel())
                || !activeAccounts(method.getId()).isEmpty();
    }

    public boolean isGatewayReady(PaymentMethod method) {
        if (!PaymentChannelSetting.ONLINE.equals(method.getPaymentChannel())) return true;
        return gatewayRegistry.isConfigured(method.getProviderCode() != null ? method.getProviderCode() : method.getCode());
    }

    /** Active accounts with real details (seeded placeholders are never shown nor accepted). */
    @Transactional(readOnly = true)
    public List<PaymentReceivingAccount> activeAccounts(Long paymentMethodId) {
        return receivingAccountRepository.findByPaymentMethod_IdAndIsActiveTrueOrderByDisplayOrderAscIdAsc(paymentMethodId)
                .stream().filter(a -> !isPlaceholder(a)).toList();
    }

    /** The V5 seed data: "RECEIVER NAME PLACEHOLDER", account 1000…0, phone 0900000000 / 0700000000. */
    public static boolean isPlaceholder(PaymentReceivingAccount a) {
        String name = a.getAccountHolderName() == null ? "" : a.getAccountHolderName().toUpperCase(java.util.Locale.ROOT);
        if (name.contains("PLACEHOLDER")) return true;
        String acc = a.getAccountNumber() == null ? "" : a.getAccountNumber().replaceAll("[^0-9]", "");
        String phone = a.getPhoneNumber() == null ? "" : a.getPhoneNumber().replaceAll("[^0-9]", "");
        return (!acc.isEmpty() && acc.matches("10*")) || phone.matches("0[79]0{8}");
    }

    @Transactional(readOnly = true)
    public List<ReceivingAccountView> publicViewsFor(Long paymentMethodId) {
        return activeAccounts(paymentMethodId).stream().map(PaymentSettingsService::toPublicView).toList();
    }

    public static ReceivingAccountView toPublicView(PaymentReceivingAccount a) {
        return ReceivingAccountView.builder()
                .id(a.getId())
                .label(a.getLabel())
                .bankName(Boolean.TRUE.equals(a.getShowBankName()) ? a.getBankName() : null)
                .accountHolderName(Boolean.TRUE.equals(a.getShowAccountHolderName()) ? a.getAccountHolderName() : null)
                .accountNumber(Boolean.TRUE.equals(a.getShowAccountNumber()) ? a.getAccountNumber() : null)
                .phoneNumber(Boolean.TRUE.equals(a.getShowPhoneNumber()) ? a.getPhoneNumber() : null)
                .note(Boolean.TRUE.equals(a.getShowNote()) ? a.getNote() : null)
                .build();
    }
}
