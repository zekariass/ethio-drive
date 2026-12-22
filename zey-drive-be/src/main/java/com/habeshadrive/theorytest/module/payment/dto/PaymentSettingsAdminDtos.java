package com.habeshadrive.theorytest.module.payment.dto;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Backoffice view and writes for payment modes, methods and receiving accounts. */
public final class PaymentSettingsAdminDtos {

    private PaymentSettingsAdminDtos() { }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Settings {
        private Long jurisdictionId;
        private Verifier verifier;
        private List<Channel> channels;
        private List<Method> methods;
        private List<String> verificationRails;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Verifier {
        /** VERITAS | VERIFY_ET | NONE (from backend config). */
        private String provider;
        /** API key present. */
        private boolean configured;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Channel {
        private String channel;
        /** Database switch (editable here). */
        private boolean enabled;
        /** Backend config switch (env BILLING_ONLINE_ENABLED / BILLING_MANUAL_ENABLED). */
        private boolean configEnabled;
        private int activeMethods;
        /** False when the active online gateway has no API key (e.g. ARIFPAY_API_KEY). */
        private boolean gatewayReady;
        /** False when no active direct-transfer method has a real account to pay into. */
        private boolean accountReady;
        /** Offered to learners right now: both switches on and at least one active, configured method. */
        private boolean effective;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Method {
        private Long id;
        private String code;
        private String displayName;
        private String paymentChannel;
        private String providerCode;
        private Integer displayOrder;
        private Boolean isActive;
        private String paymentInstructions;
        private String verificationRail;
        private List<Map<String, Object>> verificationParams;
        private List<Account> receivingAccounts;
        /** False for a direct-transfer method without a real account: learners don't see it. */
        private boolean hasAccount;
        /** True when an active receiving account still has placeholder data. */
        private boolean hasPlaceholders;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Account {
        private Long id;
        private Long paymentMethodId;
        private String label;
        private String bankName;
        private String accountHolderName;
        private String accountNumber;
        private String phoneNumber;
        private String note;
        private Boolean showBankName;
        private Boolean showAccountHolderName;
        private Boolean showAccountNumber;
        private Boolean showPhoneNumber;
        private Boolean showNote;
        private Boolean isActive;
        private Integer displayOrder;
        private Instant updatedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class ChannelWrite {
        private Boolean enabled;
    }

    /** Partial update: null fields are left unchanged. */
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class MethodWrite {
        @Size(max = 100) private String displayName;
        private Integer displayOrder;
        private Boolean isActive;
        private String paymentInstructions;
        @Size(max = 30) private String verificationRail;
        private List<Map<String, Object>> verificationParams;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class AccountWrite {
        @Size(max = 100) private String label;
        @Size(max = 100) private String bankName;
        @Size(max = 150) private String accountHolderName;
        @Size(max = 50) private String accountNumber;
        @Size(max = 20) private String phoneNumber;
        private String note;
        private Boolean showBankName;
        private Boolean showAccountHolderName;
        private Boolean showAccountNumber;
        private Boolean showPhoneNumber;
        private Boolean showNote;
        private Boolean isActive;
        private Integer displayOrder;
    }
}
