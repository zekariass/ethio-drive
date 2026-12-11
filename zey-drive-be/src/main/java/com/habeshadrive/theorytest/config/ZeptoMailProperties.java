package com.habeshadrive.theorytest.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "app.zeptomail")
public class ZeptoMailProperties {

    private String apiUrl;
    private String apiKey;
    private String fromEmail;
    private String fromName;
    private String supportToEmail;
    private String domain;
    private String agentAlias;
}
