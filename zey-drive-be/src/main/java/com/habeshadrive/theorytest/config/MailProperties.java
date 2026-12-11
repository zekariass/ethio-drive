package com.habeshadrive.theorytest.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "app.mail")
public class MailProperties {

    private Smtp smtp = new Smtp();
    private From from = new From();

    @Data
    public static class Smtp {
        private String host;
        private int port;
        private String username;
        private String password;
        private boolean auth;
        private Starttls starttls = new Starttls();
        private Ssl ssl = new Ssl();
    }

    @Data
    public static class Starttls {
        private boolean enable;
    }

    @Data
    public static class Ssl {
        private String protocols;
    }

    @Data
    public static class From {
        private String email;
        private String name;
    }
}
