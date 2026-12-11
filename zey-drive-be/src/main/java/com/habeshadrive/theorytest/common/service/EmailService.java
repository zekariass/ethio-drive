package com.habeshadrive.theorytest.common.service;

import java.util.Map;

/**
 * Email service interface for sending emails.
 * This abstraction allows for easy switching between different email providers
 * (ZeptoMail, SendGrid, Mailgun, etc.) without changing business logic.
 */
public interface EmailService {

    /**
     * Send a simple text email
     *
     * @param to Recipient email address
     * @param subject Email subject
     * @param text Plain text content
     */
    void sendSimpleEmail(String to, String subject, String text);

    /**
     * Send an HTML email
     *
     * @param to Recipient email address
     * @param subject Email subject
     * @param htmlContent HTML content
     */
    void sendHtmlEmail(String to, String subject, String htmlContent);

    /**
     * Send an HTML email with a Reply-To address
     *
     * @param to Recipient email address
     * @param subject Email subject
     * @param htmlContent HTML content
     * @param replyTo Reply-To email address (may be null)
     */
    default void sendHtmlEmail(String to, String subject, String htmlContent, String replyTo) {
        sendHtmlEmail(to, subject, htmlContent);
    }

    /**
     * Send an email using a template
     *
     * @param to Recipient email address
     * @param subject Email subject
     * @param templateName Template name (without .html extension)
     * @param templateVariables Variables to be replaced in the template
     */
    void sendTemplateEmail(String to, String subject, String templateName, Map<String, Object> templateVariables);

    /**
     * Send an email using a template with a Reply-To address
     *
     * @param to Recipient email address
     * @param subject Email subject
     * @param templateName Template name (without .html extension)
     * @param templateVariables Variables to be replaced in the template
     * @param replyTo Reply-To email address (may be null)
     */
    default void sendTemplateEmail(String to, String subject, String templateName, Map<String, Object> templateVariables, String replyTo) {
        sendTemplateEmail(to, subject, templateName, templateVariables);
    }
}
