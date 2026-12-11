package com.habeshadrive.theorytest.config;

import com.habeshadrive.theorytest.common.service.EmailService;
import com.habeshadrive.theorytest.common.service.impl.ZeptoMailService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.thymeleaf.TemplateEngine;

@Configuration
@RequiredArgsConstructor
public class EmailConfig {

    private final ZeptoMailProperties zeptoMailProperties;
    private final TemplateEngine templateEngine;

    @Bean
    @Primary
    public EmailService emailService() {
        return new ZeptoMailService(zeptoMailProperties, templateEngine);
    }
}
