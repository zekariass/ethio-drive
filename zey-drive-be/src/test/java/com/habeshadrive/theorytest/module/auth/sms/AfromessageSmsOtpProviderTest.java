package com.habeshadrive.theorytest.module.auth.sms;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@DisplayName("AfromessageSmsOtpProvider")
class AfromessageSmsOtpProviderTest {

    private RestTemplate restTemplate;
    private MockRestServiceServer mockServer;
    private AfromessageSmsOtpProvider provider;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        restTemplate = new RestTemplate();
        mockServer = MockRestServiceServer.createServer(restTemplate);
        provider = new AfromessageSmsOtpProvider(restTemplate);
        ReflectionTestUtils.setField(provider, "baseUrl", "https://api.afromessage.com/api/send");
        ReflectionTestUtils.setField(provider, "apiToken", "test-token");
        ReflectionTestUtils.setField(provider, "identifierId", "test-identifier");
        ReflectionTestUtils.setField(provider, "senderId", "ZeyDrive");
        ReflectionTestUtils.setField(provider, "messageTemplate", "Your ZeyDrive verification code is: {otp}");
    }

    @Test
    @DisplayName("should send OTP successfully when API returns acknowledge=success")
    void shouldSendOtpSuccessfully() {
        String successResponse = """
                {
                    "acknowledge": "success",
                    "response": {
                        "status": "Send is in progress...",
                        "message_id": "a3ddc51c-7ffe-4eaf-8ee1-a0c6628aaa2c",
                        "message": "123456 is your verification code",
                        "to": "+251912345678",
                        "code": "123456"
                    }
                }
                """;

        mockServer.expect(requestTo("https://api.afromessage.com/api/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer test-token"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "123456");

        mockServer.verify();
    }

    @Test
    @DisplayName("should include from and sender in request body when configured")
    void shouldIncludeFromAndSender() throws Exception {
        String successResponse = """
                {"acknowledge":"success","response":{"message_id":"abc"}}
                """;

        mockServer.expect(requestTo("https://api.afromessage.com/api/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.to").value("+251912345678"))
                .andExpect(jsonPath("$.message").value("Your ZeyDrive verification code is: 654321"))
                .andExpect(jsonPath("$.from").value("test-identifier"))
                .andExpect(jsonPath("$.sender").value("ZeyDrive"))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "654321");

        mockServer.verify();
    }

    @Test
    @DisplayName("should throw when API returns acknowledge=error")
    void shouldThrowOnAcknowledgeError() {
        String errorResponse = """
                {
                    "acknowledge": "error",
                    "response": {
                        "errors": ["Unable to send your message. Recipient address is empty..."]
                    }
                }
                """;

        mockServer.expect(requestTo("https://api.afromessage.com/api/send"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(errorResponse, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> provider.sendOtp("251912345678", "123456"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Afromessage SMS delivery failed");

        mockServer.verify();
    }

    @Test
    @DisplayName("should throw when API token is not configured")
    void shouldThrowWhenApiTokenMissing() {
        ReflectionTestUtils.setField(provider, "apiToken", "");

        assertThatThrownBy(() -> provider.sendOtp("251912345678", "123456"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("not configured");
    }

    @Test
    @DisplayName("should prepend + to canonical phone number for recipient")
    void shouldPrependPlusToRecipient() throws Exception {
        String successResponse = """
                {"acknowledge":"success","response":{"message_id":"abc"}}
                """;

        mockServer.expect(requestTo("https://api.afromessage.com/api/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.to").value("+251912345678"))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "123456");

        mockServer.verify();
    }
}
