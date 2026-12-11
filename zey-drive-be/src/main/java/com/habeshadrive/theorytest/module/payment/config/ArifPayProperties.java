package com.habeshadrive.theorytest.module.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

/**
 * ArifPay settings ({@code app.billing.arifpay.*}, see application.yml and _handoff/BE-3.md).
 * <p>
 * Paths and the session-expiry format are configurable because they come from ArifPay's public
 * Postman collections and still have to be confirmed with ArifPay.
 */
@Configuration
@ConfigurationProperties(prefix = "app.billing.arifpay")
@Getter
@Setter
public class ArifPayProperties {

    public static final String SANDBOX_BASE_URL = "https://gateway.arifpay.org";
    public static final String PRODUCTION_BASE_URL = "https://gateway.arifpay.net";

    /** ARIFPAY_BASE_URL. Empty = derived from {@link #sandbox}. */
    private String baseUrl;
    /** ARIFPAY_API_KEY, sent as {@code x-arifpay-key}. No default. */
    private String apiKey;
    /** ARIFPAY_SANDBOX (default true): sandbox create path, top-level amount, optional sim-mode header. */
    private boolean sandbox = true;
    /** ARIFPAY_SANDBOX_SIM_MODE: SUCCESS | FAIL; sent as x-arifpay-sim-mode in sandbox only. Empty = not sent. */
    private String sandboxSimMode;
    /** ARIFPAY_NOTIFY_URL. Empty = {BACKEND_BASE_URL}/api/v1/webhooks/billing/arifpay. */
    private String notifyUrl;
    /** PUBLIC_WEB_URL: successUrl/cancelUrl/errorUrl are {publicWebUrl}/payment/return?ref=… */
    private String publicWebUrl;
    /** ArifPay {@code lang}. Only EN is confirmed. */
    private String lang = "EN";
    /** How long a checkout session stays open. */
    private int sessionExpiryMinutes = 180;
    /**
     * Reconciliation keeps checking this long after our own expiry, because the zone ArifPay reads
     * {@code expireDate} in is not confirmed (we send Addis Ababa local time).
     */
    private int expiryGraceMinutes = 240;
    /** Zone used to format {@code expireDate} (yyyy-MM-dd'T'HH:mm:ss, no offset). */
    private String expireZone = "Africa/Addis_Ababa";
    /** Optional {@code paymentMethods} list (e.g. TELEBIRR, CBE). Empty = omitted (production default). */
    private List<String> paymentMethods = new ArrayList<>();
    /** Optional beneficiary; added as {@code beneficiaries[0]} when both are set. */
    private String beneficiaryAccount;
    private String beneficiaryBank;
    /** Telebirr USSD flow: {@code direct} (one call) or {@code two-step} (session, then transfer). */
    private String telebirrMode = "direct";

    private String createSessionPath = "/api/checkout/session";
    private String sandboxCreateSessionPath = "/api/sandbox/c2b/session";
    /** {sessionId} is replaced. */
    private String sessionStatusPath = "/api/checkout/session/{sessionId}";
    /** Fallback status call; {sessionId} is replaced. */
    private String verifyTransactionPath = "/api/verify/transaction?uuid={sessionId}";
    private String telebirrDirectPath = "/api/checkout/telebirr-ussd/transfer/direct";
    private String telebirrTransferPath = "/api/checkout/telebirr-ussd/transfer";

    private int connectTimeoutMs = 10_000;
    private int readTimeoutMs = 30_000;

    /** Reconciliation: frequent phase length and interval, then hourly. */
    private int reconcileFastPhaseMinutes = 30;
    private long reconcileIntervalMs = 120_000;
    private int reconcileSlowIntervalMinutes = 60;

    public String effectiveBaseUrl() {
        String b = isSet(baseUrl) ? baseUrl.trim() : (sandbox ? SANDBOX_BASE_URL : PRODUCTION_BASE_URL);
        return b.endsWith("/") ? b.substring(0, b.length() - 1) : b;
    }

    public boolean isConfigured() {
        return isSet(apiKey);
    }

    /** Blank or an unresolved ${…} placeholder counts as unset. */
    public static boolean isSet(String v) {
        return v != null && !v.isBlank() && !v.startsWith("${");
    }
}
