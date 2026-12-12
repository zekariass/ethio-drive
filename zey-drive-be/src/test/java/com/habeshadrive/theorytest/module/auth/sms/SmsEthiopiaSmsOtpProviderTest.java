package com.habeshadrive.theorytest.module.auth.sms;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@DisplayName("SmsEthiopiaSmsOtpProvider")
class SmsEthiopiaSmsOtpProviderTest {

    private RestTemplate restTemplate;
    private MockRestServiceServer mockServer;
    private SmsEthiopiaSmsOtpProvider provider;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        restTemplate = new RestTemplate();
        mockServer = MockRestServiceServer.createServer(restTemplate);
        provider = new SmsEthiopiaSmsOtpProvider(restTemplate);
        ReflectionTestUtils.setField(provider, "baseUrl", "https://smsethiopia.com/api/sms/send");
        ReflectionTestUtils.setField(provider, "apiKey", "test-api-key");
        ReflectionTestUtils.setField(provider, "messageTemplate", "Your ZeyDrive verification code is: {otp}");
    }

    @Test
    @DisplayName("should send OTP successfully when API returns status=success")
    void shouldSendOtpSuccessfully() {
        String successResponse = """
                {
                    "status": "success",
                    "message": "SMS sent successfully"
                }
                """;

        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("KEY", "test-api-key"))
                .andExpect(content().contentType(MediaType.APPLICATION_JSON))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "123456");

        mockServer.verify();
    }

    @Test
    @DisplayName("should include msisdn and text in request body")
    void shouldIncludeMsisdnAndText() throws Exception {
        String successResponse = """
                {"status":"success","message":"SMS sent successfully"}
                """;

        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.msisdn").value("251912345678"))
                .andExpect(jsonPath("$.text").value("Your ZeyDrive verification code is: 654321"))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "654321");

        mockServer.verify();
    }

    @Test
    @DisplayName("should throw when API returns non-success status")
    void shouldThrowOnNonSuccessStatus() {
        String errorResponse = """
                {
                    "status": "error",
                    "message": "Invalid API key"
                }
                """;

        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(errorResponse, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> provider.sendOtp("251912345678", "123456"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Invalid API key");

        mockServer.verify();
    }

    @Test
    @DisplayName("should throw when API key is not configured")
    void shouldThrowWhenApiKeyMissing() {
        ReflectionTestUtils.setField(provider, "apiKey", "");

        assertThatThrownBy(() -> provider.sendOtp("251912345678", "123456"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("not configured");
    }

    @Test
    @DisplayName("should not prepend + to canonical phone number for msisdn")
    void shouldNotPrependPlusToMsisdn() throws Exception {
        String successResponse = """
                {"status":"success","message":"SMS sent successfully"}
                """;

        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.msisdn").value("251912345678"))
                .andRespond(withSuccess(successResponse, MediaType.APPLICATION_JSON));

        provider.sendOtp("251912345678", "123456");

        mockServer.verify();
    }

    @Test
    @DisplayName("accepts the documented v1 success answer {sent:true}")
    void shouldAcceptSentTrue() {
        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andExpect(header("KEY", "test-api-key"))
                .andRespond(withSuccess("{\"sent\":true,\"id\":0,\"description\":\"Accepted for delivery\"}",
                        MediaType.APPLICATION_JSON));
        provider.sendOtp("251912345678", "123456");
        mockServer.verify();
    }

    @Test
    @DisplayName("reports the gateway error code (e.g. 10007 not whitelisted)")
    void shouldReportGatewayErrorCode() {
        mockServer.expect(requestTo("https://smsethiopia.com/api/sms/send"))
                .andRespond(withSuccess("{\"error_message\":\"recipient is not whitelisted for this starter campaign. Error Code :: 10007\"}",
                        MediaType.APPLICATION_JSON));
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> provider.sendOtp("251912345678", "123456"))
                .isInstanceOf(SmsDeliveryException.class)
                .satisfies(e -> org.assertj.core.api.Assertions.assertThat(((SmsDeliveryException) e).getCode()).isEqualTo("10007"));
    }
}
