package com.habeshadrive.theorytest.module.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "verify-et")
@Getter
@Setter
public class VerifyEtProperties {

    private String baseUrl = "https://verify.et";
    private String apiKey = "";
    private String webhookPath = "/api/v1/webhooks/billing/verify-et";
    private int waitMs = 5000;
    private String webhookSigningSecret = "";
    private boolean requireWebhookSignature = false;

    private int staleAfterMinutes = 10;
    private int maxAgeHours = 48;
    private long reconciliationIntervalMs = 120000;

    private int activePollInitialDelayMs = 5000;
    private double activePollBackoffMultiplier = 2.0;
    private int activePollMaxDurationMinutes = 15;
    private long activePollMaxDelayMs = 300000;
}
