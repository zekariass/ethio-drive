package com.habeshadrive.theorytest.module.auth.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthEmailService {
    
    private final com.habeshadrive.theorytest.common.service.EmailService emailService;
    
    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;
    
    @Value("${app.frontend.password-reset-path:/password/reset-password}")
    private String passwordResetPath;
    
    @Value("${app.name:Zey Drive}")
    private String appName;
    
    /**
     * Send email verification email
     */
    public void sendVerificationEmail(String email, String token) {
        String verificationLink = frontendUrl + "/verify-email?token=" + token;
        
        log.info("Sending verification email to: {}", email);
        log.info("Verification Link: {}", verificationLink);
        
        Map<String, Object> variables = new HashMap<>();
        variables.put("verificationLink", verificationLink);
        
        try {
            emailService.sendTemplateEmail(
                email,
                "Verify your email address - " + appName,
                "email-verification",
                variables
            );
            log.info("Verification email sent successfully to: {}", email);
        } catch (Exception e) {
            log.error("Failed to send verification email to {}: {}", email, e.getMessage());
            log.info("Verification Link (fallback): {}", verificationLink);
        }
    }
    
    /**
     * Send a 6-digit sign-in code. Unlike the other mails this one throws when sending fails:
     * the learner is waiting for it, so the request must fail instead of looking sent.
     * The code itself is never logged.
     */
    public void sendLoginCode(String email, String code, long expiryMinutes) {
        Map<String, Object> variables = new HashMap<>();
        variables.put("code", code);
        variables.put("expiryMinutes", expiryMinutes);
        variables.put("appName", appName);
        try {
            emailService.sendTemplateEmail(email, code + " is your " + appName + " sign-in code", "login-code", variables);
        } catch (Exception e) {
            log.error("Failed to send sign-in code email to {}: {}", email, e.getMessage());
            throw new com.habeshadrive.theorytest.common.exception.BadRequestException(
                    "We could not send the email. Please check the address and try again.");
        }
    }

    /**
     * Send password reset email with HTML template
     */
    public void sendPasswordResetEmail(String email, String token) {
        String resetLink = frontendUrl + passwordResetPath + "?token=" + token;
        
        log.info("Sending password reset email to: {}", email);
        log.info("Reset Link: {}", resetLink);
        
        Map<String, Object> variables = new HashMap<>();
        variables.put("resetLink", resetLink);
        
        try {
            emailService.sendTemplateEmail(
                email,
                "Reset your Zey Drive password",
                "password-reset",
                variables
            );
            log.info("Password reset email sent successfully to: {}", email);
        } catch (Exception e) {
            log.error("Failed to send password reset email to {}: {}", email, e.getMessage());
            log.info("Reset Link (fallback): {}", resetLink);
        }
    }
    
    /**
     * Send welcome email after successful registration
     */
    public void sendWelcomeEmail(String email, String fullName) {
        log.info("Sending welcome email to: {}", email);
        
        Map<String, Object> variables = new HashMap<>();
        variables.put("fullName", fullName);
        variables.put("appName", appName);
        
        try {
            emailService.sendTemplateEmail(
                email,
                "Welcome to " + appName,
                "welcome",
                variables
            );
            log.info("Welcome email sent successfully to: {}", email);
        } catch (Exception e) {
            log.error("Failed to send welcome email to {}: {}", email, e.getMessage());
        }
    }
    
    /**
     * Send password changed confirmation email
     */
    public void sendPasswordChangedEmail(String email) {
        log.info("Sending password changed confirmation email to: {}", email);
        
        Map<String, Object> variables = new HashMap<>();
        variables.put("appName", appName);
        
        try {
            emailService.sendTemplateEmail(
                email,
                "Your " + appName + " Password Has Been Changed",
                "password-changed",
                variables
            );
            log.info("Password changed confirmation email sent successfully to: {}", email);
        } catch (Exception e) {
            log.error("Failed to send password changed confirmation email to {}: {}", email, e.getMessage());
        }
    }
}
