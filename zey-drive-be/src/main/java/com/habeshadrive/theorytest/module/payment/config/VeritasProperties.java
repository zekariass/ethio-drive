package com.habeshadrive.theorytest.module.payment.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/** Veritas (veritas.et) receipt verification. Without an API key, transfers wait for admin review. */
@Configuration
@ConfigurationProperties(prefix = "veritas")
@Getter
@Setter
public class VeritasProperties {

    /** Hosted Veritas API (per https://veritas.et/docs). */
    private String baseUrl = "https://verifyapi.leulzenebe.pro";
    /** x-api-key, e.g. sk_live_... */
    private String apiKey = "";
    private int connectTimeoutMs = 10000;
    /** Receipt checks scrape the bank's receipt page, so allow time. */
    private int readTimeoutMs = 45000;
    /** Time zone used for receipt dates that carry none. */
    private String timeZone = "Africa/Addis_Ababa";
}
