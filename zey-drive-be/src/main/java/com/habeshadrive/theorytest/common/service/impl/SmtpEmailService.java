package com.habeshadrive.theorytest.common.service.impl;

import com.habeshadrive.theorytest.common.service.EmailService;
import com.habeshadrive.theorytest.config.MailProperties;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.util.Map;
import java.util.Properties;

/**
 * SMTP-based email service implementation.
 * Works with any SMTP provider (ZeptoMail, Gmail, SendGrid SMTP, Mailgun SMTP, etc.)
 * NOTE: Currently disabled in favor of ZeptoMailService (REST API).
 * To re-enable, add @Service annotation and remove ZeptoMailService @Primary bean.
 */
@Slf4j
@RequiredArgsConstructor
public class SmtpEmailService implements EmailService {

    private final MailProperties mailProperties;
    private final TemplateEngine templateEngine;

    @Override
    public void sendSimpleEmail(String to, String subject, String text) {
        try {
            Session session = createSession();
            MimeMessage message = new MimeMessage(session);
            
            message.setFrom(new InternetAddress(
                    mailProperties.getFrom().getEmail(),
                    mailProperties.getFrom().getName()
            ));
            message.addRecipient(Message.RecipientType.TO, new InternetAddress(to));
            message.setSubject(subject);
            message.setText(text);

            sendMessage(session, message);
            
            log.info("Simple email sent successfully to {}", to);
        } catch (Exception e) {
            log.error("Failed to send simple email to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("Failed to send email", e);
        }
    }

    @Override
    public void sendHtmlEmail(String to, String subject, String htmlContent) {
        try {
            Session session = createSession();
            MimeMessage message = new MimeMessage(session);
            
            message.setFrom(new InternetAddress(
                    mailProperties.getFrom().getEmail(),
                    mailProperties.getFrom().getName()
            ));
            message.addRecipient(Message.RecipientType.TO, new InternetAddress(to));
            message.setSubject(subject);
            message.setContent(htmlContent, "text/html; charset=utf-8");

            sendMessage(session, message);
            
            log.info("HTML email sent successfully to {}", to);
        } catch (Exception e) {
            log.error("Failed to send HTML email to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("Failed to send email", e);
        }
    }

    @Override
    public void sendTemplateEmail(String to, String subject, String templateName, Map<String, Object> templateVariables) {
        try {
            Context context = new Context();
            templateVariables.forEach(context::setVariable);
            
            String htmlContent = templateEngine.process("email/" + templateName, context);
            
            sendHtmlEmail(to, subject, htmlContent);
            
            log.info("Template email '{}' sent successfully to {}", templateName, to);
        } catch (Exception e) {
            log.error("Failed to send template email '{}' to {}: {}", templateName, to, e.getMessage(), e);
            throw new RuntimeException("Failed to send template email", e);
        }
    }

    /**
     * Create SMTP session with configured properties
     */
    private Session createSession() {
        Properties properties = new Properties();
        properties.setProperty("mail.smtp.host", mailProperties.getSmtp().getHost());
        properties.put("mail.smtp.port", String.valueOf(mailProperties.getSmtp().getPort()));
        properties.put("mail.smtp.auth", String.valueOf(mailProperties.getSmtp().isAuth()));
        properties.put("mail.smtp.starttls.enable", String.valueOf(mailProperties.getSmtp().getStarttls().isEnable()));
        properties.put("mail.smtp.from", mailProperties.getFrom().getEmail());
        properties.put("mail.smtp.ssl.protocols", mailProperties.getSmtp().getSsl().getProtocols());
        
        return Session.getInstance(properties);
    }

    /**
     * Send message using SMTP transport
     */
    private void sendMessage(Session session, MimeMessage message) throws MessagingException {
        Transport transport = null;
        try {
            transport = session.getTransport("smtp");
            transport.connect(
                    mailProperties.getSmtp().getHost(),
                    mailProperties.getSmtp().getPort(),
                    mailProperties.getSmtp().getUsername(),
                    mailProperties.getSmtp().getPassword()
            );
            transport.sendMessage(message, message.getAllRecipients());
        } finally {
            if (transport != null) {
                transport.close();
            }
        }
    }
}
