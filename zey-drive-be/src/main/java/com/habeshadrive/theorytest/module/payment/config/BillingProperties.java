package com.habeshadrive.theorytest.module.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.billing")
@Getter
@Setter
public class BillingProperties {

    private int maxTransferAgeHours = 48;

    /** Backend-level switches. A payment mode is offered only when it is on here AND in the database. */
    private Channels channels = new Channels();

    private Verifier verifier = new Verifier();

    @Getter
    @Setter
    public static class Channels {
        /** ArifPay (and any other ONLINE_PAYMENT method). */
        private boolean onlineEnabled = true;
        /** Pay directly (Telebirr, CBE...) and verify the receipt. */
        private boolean manualEnabled = true;
    }

    @Getter
    @Setter
    public static class Verifier {
        /** Who checks manual-transfer receipts: VERITAS (default), VERIFY_ET, or NONE (admin review only). */
        private String provider = "VERITAS";
    }
}
