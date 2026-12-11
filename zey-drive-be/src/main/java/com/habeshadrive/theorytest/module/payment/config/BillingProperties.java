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

    private int maxTransferAgeHours = 24;
}
