package com.habeshadrive.theorytest.common.service.impl;

import com.habeshadrive.theorytest.common.service.EmailService;
import com.habeshadrive.theorytest.config.ZeptoMailProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.io.BufferedReader;
import java.time.Year;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ZeptoMailService implements EmailService {

    private final ZeptoMailProperties zeptoMailProperties;
    private final TemplateEngine templateEngine;

    @Override
    public void sendSimpleEmail(String to, String subject, String text) {
        try {
            JSONObject emailPayload = new JSONObject();
            
            JSONObject from = new JSONObject();
            from.put("address", zeptoMailProperties.getFromEmail());
            from.put("name", zeptoMailProperties.getFromName());
            emailPayload.put("from", from);
            
            JSONArray toArray = new JSONArray();
            JSONObject toRecipient = new JSONObject();
            JSONObject emailAddress = new JSONObject();
            emailAddress.put("address", to);
            toRecipient.put("email_address", emailAddress);
            toArray.put(toRecipient);
            emailPayload.put("to", toArray);
            
            emailPayload.put("subject", subject);
            emailPayload.put("textbody", text);
            
            sendEmail(emailPayload);
            
            log.info("Simple email sent successfully to {}", to);
        } catch (Exception e) {
            log.error("Failed to send simple email to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("Failed to send email", e);
        }
    }

    @Override
    public void sendHtmlEmail(String to, String subject, String htmlContent) {
        try {
            JSONObject emailPayload = new JSONObject();
            
            JSONObject from = new JSONObject();
            from.put("address", zeptoMailProperties.getFromEmail());
            from.put("name", zeptoMailProperties.getFromName());
            emailPayload.put("from", from);
            
            JSONArray toArray = new JSONArray();
            JSONObject toRecipient = new JSONObject();
            JSONObject emailAddress = new JSONObject();
            emailAddress.put("address", to);
            toRecipient.put("email_address", emailAddress);
            toArray.put(toRecipient);
            emailPayload.put("to", toArray);
            
            emailPayload.put("subject", subject);
            emailPayload.put("htmlbody", htmlContent);
            
            sendEmail(emailPayload);
            
            log.info("HTML email sent successfully to {}", to);
        } catch (Exception e) {
            log.error("Failed to send HTML email to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("Failed to send email", e);
        }
    }

    @Override
    public void sendHtmlEmail(String to, String subject, String htmlContent, String replyTo) {
        try {
            JSONObject emailPayload = new JSONObject();

            JSONObject from = new JSONObject();
            from.put("address", zeptoMailProperties.getFromEmail());
            from.put("name", zeptoMailProperties.getFromName());
            emailPayload.put("from", from);

            JSONArray toArray = new JSONArray();
            JSONObject toRecipient = new JSONObject();
            JSONObject emailAddress = new JSONObject();
            emailAddress.put("address", to);
            toRecipient.put("email_address", emailAddress);
            toArray.put(toRecipient);
            emailPayload.put("to", toArray);

            emailPayload.put("subject", subject);
            emailPayload.put("htmlbody", htmlContent);

            if (replyTo != null && !replyTo.isBlank()) {
                JSONObject replyToObj = new JSONObject();
                replyToObj.put("address", replyTo);
                emailPayload.put("reply_to", replyToObj);
            }

            sendEmail(emailPayload);

            log.info("HTML email with reply-to sent successfully to {}", to);
        } catch (Exception e) {
            log.error("Failed to send HTML email with reply-to to {}: {}", to, e.getMessage(), e);
            throw new RuntimeException("Failed to send email", e);
        }
    }

    @Override
    public void sendTemplateEmail(String to, String subject, String templateName, Map<String, Object> templateVariables) {
        try {
            Context context = new Context();
            templateVariables.forEach(context::setVariable);
            context.setVariable("currentYear", Year.now().getValue());
            
            String htmlContent = templateEngine.process("email/" + templateName, context);
            
            sendHtmlEmail(to, subject, htmlContent);
            
            log.info("Template email '{}' sent successfully to {}", templateName, to);
        } catch (Exception e) {
            log.error("Failed to send template email '{}' to {}: {}", templateName, to, e.getMessage(), e);
            throw new RuntimeException("Failed to send template email", e);
        }
    }

    @Override
    public void sendTemplateEmail(String to, String subject, String templateName, Map<String, Object> templateVariables, String replyTo) {
        try {
            Context context = new Context();
            templateVariables.forEach(context::setVariable);
            context.setVariable("currentYear", Year.now().getValue());

            String htmlContent = templateEngine.process("email/" + templateName, context);

            sendHtmlEmail(to, subject, htmlContent, replyTo);

            log.info("Template email '{}' with reply-to sent successfully to {}", templateName, to);
        } catch (Exception e) {
            log.error("Failed to send template email '{}' with reply-to to {}: {}", templateName, to, e.getMessage(), e);
            throw new RuntimeException("Failed to send template email", e);
        }
    }

    private void sendEmail(JSONObject emailPayload) throws Exception {
        HttpURLConnection conn = null;
        BufferedReader br = null;
        
        try {
            URL url = new URL(zeptoMailProperties.getApiUrl());
            conn = (HttpURLConnection) url.openConnection();
            conn.setDoOutput(true);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Authorization", zeptoMailProperties.getApiKey());
            
            try (OutputStream os = conn.getOutputStream()) {
                byte[] input = emailPayload.toString().getBytes(StandardCharsets.UTF_8);
                os.write(input, 0, input.length);
                os.flush();
            }
            
            int responseCode = conn.getResponseCode();
            
            if (responseCode >= 200 && responseCode < 300) {
                br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                StringBuilder response = new StringBuilder();
                String output;
                while ((output = br.readLine()) != null) {
                    response.append(output);
                }
                log.debug("ZeptoMail API response: {}", response.toString());
            } else {
                br = new BufferedReader(new InputStreamReader(conn.getErrorStream(), StandardCharsets.UTF_8));
                StringBuilder errorResponse = new StringBuilder();
                String output;
                while ((output = br.readLine()) != null) {
                    errorResponse.append(output);
                }
                log.error("ZeptoMail API error response ({}): {}", responseCode, errorResponse.toString());
                throw new RuntimeException("ZeptoMail API returned error: " + errorResponse.toString());
            }
            
        } finally {
            if (br != null) {
                try {
                    br.close();
                } catch (Exception e) {
                    log.error("Error closing BufferedReader: {}", e.getMessage());
                }
            }
            if (conn != null) {
                try {
                    conn.disconnect();
                } catch (Exception e) {
                    log.error("Error disconnecting HttpURLConnection: {}", e.getMessage());
                }
            }
        }
    }
}
