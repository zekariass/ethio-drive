package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.content.service.ContentSettingsService;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.PaymentChannelSetting;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentReceivingAccount;
import com.habeshadrive.theorytest.module.payment.dto.PaymentSettingsAdminDtos.*;
import com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentChannelSettingRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentMethodRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentReceivingAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/** Backoffice: switch payment modes and methods on/off, and edit the accounts learners pay into. */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminPaymentSettingsService {

    private static final List<String> CHANNELS = List.of(PaymentChannelSetting.ONLINE, PaymentChannelSetting.MANUAL);

    private final PaymentChannelSettingRepository channelRepository;
    private final PaymentMethodRepository methodRepository;
    private final PaymentReceivingAccountRepository accountRepository;
    private final PaymentSettingsService paymentSettingsService;
    private final ContentSettingsService contentSettingsService;
    private final BillingProperties billingProperties;
    private final VeritasAdapter veritasAdapter;
    private final VerifyEtAdapter verifyEtAdapter;

    @Transactional(readOnly = true)
    public Settings get(Long jurisdictionId) {
        Long jid = jurisdictionId != null ? jurisdictionId : contentSettingsService.defaultJurisdiction().getId();
        List<PaymentMethod> methods = methodRepository.findAll().stream()
                .filter(m -> jid.equals(m.getJurisdictionId()))
                .sorted(Comparator.comparing(PaymentMethod::getPaymentChannel).reversed()
                        .thenComparing(PaymentMethod::getDisplayOrder).thenComparing(PaymentMethod::getId))
                .toList();

        List<Channel> channels = CHANNELS.stream().map(ch -> {
            List<PaymentMethod> activeMethods = methods.stream()
                    .filter(m -> ch.equals(m.getPaymentChannel()) && Boolean.TRUE.equals(m.getIsActive())).toList();
            int active = activeMethods.size();
            boolean ready = activeMethods.stream().anyMatch(paymentSettingsService::isGatewayReady);
            boolean account = activeMethods.stream().anyMatch(paymentSettingsService::hasAccountToPayInto);
            boolean db = paymentSettingsService.isChannelEnabledInDb(jid, ch);
            boolean cfg = paymentSettingsService.isChannelEnabledInConfig(ch);
            return Channel.builder().channel(ch).enabled(db).configEnabled(cfg).activeMethods(active)
                    .gatewayReady(active == 0 || ready).accountReady(active == 0 || account)
                    .effective(db && cfg && ready && account).build();
        }).toList();

        return Settings.builder()
                .jurisdictionId(jid)
                .verifier(verifier())
                .channels(channels)
                .methods(methods.stream().map(this::toMethod).toList())
                .verificationRails(VeritasAdapter.RAILS.stream().sorted().toList())
                .build();
    }

    @Transactional
    public Settings setChannel(String channel, boolean enabled, Long jurisdictionId) {
        String ch = channel == null ? "" : channel.trim().toUpperCase(Locale.ROOT);
        if (!CHANNELS.contains(ch)) throw new BadRequestException("channel must be ONLINE_PAYMENT or MANUAL_TRANSFER");
        Long jid = jurisdictionId != null ? jurisdictionId : contentSettingsService.defaultJurisdiction().getId();
        PaymentChannelSetting row = channelRepository.findByJurisdictionIdAndChannel(jid, ch)
                .orElseGet(() -> PaymentChannelSetting.builder().jurisdictionId(jid).channel(ch).build());
        row.setIsEnabled(enabled);
        channelRepository.save(row);
        log.info("Payment mode {} {} for jurisdiction {}", ch, enabled ? "enabled" : "disabled", jid);
        return get(jid);
    }

    @Transactional
    public Method updateMethod(Long id, MethodWrite w) {
        PaymentMethod m = methodRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentMethod", "id", String.valueOf(id)));
        if (w.getDisplayName() != null) {
            if (w.getDisplayName().isBlank()) throw new BadRequestException("displayName cannot be empty");
            m.setDisplayName(w.getDisplayName().trim());
        }
        if (w.getDisplayOrder() != null) m.setDisplayOrder(w.getDisplayOrder());
        if (w.getPaymentInstructions() != null) m.setPaymentInstructions(blankToNull(w.getPaymentInstructions()));
        if (w.getVerificationParams() != null) m.setVerificationParams(w.getVerificationParams());
        if (w.getVerificationRail() != null) {
            String rail = w.getVerificationRail().trim().toUpperCase(Locale.ROOT);
            if (rail.isEmpty()) {
                m.setVerificationRail(null);
            } else if (!VeritasAdapter.RAILS.contains(rail)) {
                throw new BadRequestException("verificationRail must be one of " + VeritasAdapter.RAILS);
            } else {
                m.setVerificationRail(rail);
            }
        }
        if (w.getIsActive() != null && !w.getIsActive().equals(m.getIsActive())) {
            if (w.getIsActive()) checkCanActivate(m);
            m.setIsActive(w.getIsActive());
        }
        methodRepository.saveAndFlush(m);
        log.info("Payment method {} updated (active={})", m.getCode(), m.getIsActive());
        return toMethod(m);
    }

    @Transactional
    public Account addAccount(Long methodId, AccountWrite w) {
        PaymentMethod m = methodRepository.findById(methodId)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentMethod", "id", String.valueOf(methodId)));
        if (!PaymentChannelSetting.MANUAL.equals(m.getPaymentChannel())) {
            throw new BadRequestException("Receiving accounts belong to direct-transfer (MANUAL_TRANSFER) methods");
        }
        PaymentReceivingAccount a = PaymentReceivingAccount.builder().paymentMethod(m).build();
        apply(a, w);
        if (w.getDisplayOrder() == null) {
            a.setDisplayOrder(accountRepository.findByPaymentMethod_IdOrderByDisplayOrderAscIdAsc(methodId).size() * 10);
        }
        validate(a);
        return toAccount(accountRepository.save(a));
    }

    @Transactional
    public Account updateAccount(Long id, AccountWrite w) {
        PaymentReceivingAccount a = accountRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentReceivingAccount", "id", String.valueOf(id)));
        apply(a, w);
        validate(a);
        PaymentMethod m = a.getPaymentMethod();
        if (Boolean.TRUE.equals(m.getIsActive()) && activeUsableAccounts(m.getId(), a) == 0) {
            throw new BadRequestException("An active method needs at least one active account with real details. Deactivate the method first.");
        }
        return toAccount(accountRepository.save(a));
    }

    @Transactional
    public void deleteAccount(Long id) {
        PaymentReceivingAccount a = accountRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentReceivingAccount", "id", String.valueOf(id)));
        PaymentMethod m = a.getPaymentMethod();
        if (Boolean.TRUE.equals(m.getIsActive())) {
            long others = accountRepository.findByPaymentMethod_IdAndIsActiveTrueOrderByDisplayOrderAscIdAsc(m.getId()).stream()
                    .filter(x -> !x.getId().equals(id) && !isPlaceholder(x)).count();
            if (others == 0) {
                throw new BadRequestException("This is the method's last usable account. Deactivate the method first.");
            }
        }
        accountRepository.delete(a);
    }

    // ------------------------------------------------------------------ helpers

    private void checkCanActivate(PaymentMethod m) {
        if (PaymentChannelSetting.ONLINE.equals(m.getPaymentChannel())) {
            methodRepository.findActiveOnlinePaymentMethod().ifPresent(other -> {
                if (!other.getId().equals(m.getId())) {
                    throw new BadRequestException("Only one online method can be active. Deactivate " + other.getDisplayName() + " first.");
                }
            });
            return;
        }
        if (activeUsableAccounts(m.getId(), null) == 0) {
            throw new BadRequestException("Add an active receiving account with real details (not the placeholder) before activating " + m.getDisplayName() + ".");
        }
    }

    /** Active accounts without placeholder data; {@code edited} replaces its stored copy. */
    private long activeUsableAccounts(Long methodId, PaymentReceivingAccount edited) {
        return accountRepository.findByPaymentMethod_IdOrderByDisplayOrderAscIdAsc(methodId).stream()
                .map(x -> edited != null && x.getId().equals(edited.getId()) ? edited : x)
                .filter(x -> Boolean.TRUE.equals(x.getIsActive()) && !isPlaceholder(x))
                .count();
    }

    static boolean isPlaceholder(PaymentReceivingAccount a) {
        return PaymentSettingsService.isPlaceholder(a);
    }

    private void apply(PaymentReceivingAccount a, AccountWrite w) {
        if (w.getLabel() != null) a.setLabel(blankToNull(w.getLabel()));
        if (w.getBankName() != null) a.setBankName(blankToNull(w.getBankName()));
        if (w.getAccountHolderName() != null) a.setAccountHolderName(blankToNull(w.getAccountHolderName()));
        if (w.getAccountNumber() != null) a.setAccountNumber(blankToNull(w.getAccountNumber()));
        if (w.getPhoneNumber() != null) a.setPhoneNumber(blankToNull(w.getPhoneNumber()));
        if (w.getNote() != null) a.setNote(blankToNull(w.getNote()));
        if (w.getShowBankName() != null) a.setShowBankName(w.getShowBankName());
        if (w.getShowAccountHolderName() != null) a.setShowAccountHolderName(w.getShowAccountHolderName());
        if (w.getShowAccountNumber() != null) a.setShowAccountNumber(w.getShowAccountNumber());
        if (w.getShowPhoneNumber() != null) a.setShowPhoneNumber(w.getShowPhoneNumber());
        if (w.getShowNote() != null) a.setShowNote(w.getShowNote());
        if (w.getIsActive() != null) a.setIsActive(w.getIsActive());
        if (w.getDisplayOrder() != null) a.setDisplayOrder(w.getDisplayOrder());
    }

    private static void validate(PaymentReceivingAccount a) {
        if (a.getAccountNumber() == null && a.getPhoneNumber() == null) {
            throw new BadRequestException("Enter an account number or a phone number");
        }
        if (a.getAccountNumber() != null && !a.getAccountNumber().matches("[0-9 \\-]{6,50}")) {
            throw new BadRequestException("Account number may contain digits, spaces and dashes only");
        }
        if (a.getPhoneNumber() != null && !a.getPhoneNumber().matches("\\+?[0-9 ]{9,20}")) {
            throw new BadRequestException("Phone number looks invalid (e.g. 0911234567 or +251911234567)");
        }
    }

    private Verifier verifier() {
        String p = billingProperties.getVerifier() != null && billingProperties.getVerifier().getProvider() != null
                ? billingProperties.getVerifier().getProvider().trim().toUpperCase(Locale.ROOT) : "VERITAS";
        boolean configured = switch (p) {
            case "VERITAS" -> veritasAdapter.isConfigured();
            case "VERIFY_ET" -> verifyEtAdapter.isConfigured();
            default -> false;
        };
        return Verifier.builder().provider(p).configured(configured).build();
    }

    private Method toMethod(PaymentMethod m) {
        List<PaymentReceivingAccount> accounts = accountRepository.findByPaymentMethod_IdOrderByDisplayOrderAscIdAsc(m.getId());
        return Method.builder()
                .id(m.getId()).code(m.getCode()).displayName(m.getDisplayName())
                .paymentChannel(m.getPaymentChannel()).providerCode(m.getProviderCode())
                .displayOrder(m.getDisplayOrder()).isActive(m.getIsActive())
                .paymentInstructions(m.getPaymentInstructions())
                .verificationRail(m.getVerificationRail())
                .verificationParams(m.getVerificationParams())
                .receivingAccounts(accounts.stream().map(this::toAccount).toList())
                .hasAccount(paymentSettingsService.hasAccountToPayInto(m))
                .hasPlaceholders(accounts.stream().anyMatch(a -> Boolean.TRUE.equals(a.getIsActive()) && isPlaceholder(a)))
                .build();
    }

    private Account toAccount(PaymentReceivingAccount a) {
        return Account.builder()
                .id(a.getId()).paymentMethodId(a.getPaymentMethod().getId())
                .label(a.getLabel()).bankName(a.getBankName()).accountHolderName(a.getAccountHolderName())
                .accountNumber(a.getAccountNumber()).phoneNumber(a.getPhoneNumber()).note(a.getNote())
                .showBankName(a.getShowBankName()).showAccountHolderName(a.getShowAccountHolderName())
                .showAccountNumber(a.getShowAccountNumber()).showPhoneNumber(a.getShowPhoneNumber())
                .showNote(a.getShowNote()).isActive(a.getIsActive()).displayOrder(a.getDisplayOrder())
                .updatedAt(a.getUpdatedAt())
                .build();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
