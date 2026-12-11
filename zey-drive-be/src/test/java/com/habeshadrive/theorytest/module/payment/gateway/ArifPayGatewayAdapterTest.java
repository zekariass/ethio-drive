package com.habeshadrive.theorytest.module.payment.gateway;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.config.ArifPayProperties;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayInitRequest;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayInitResponse;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayPaymentStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class ArifPayGatewayAdapterTest {

    private RestTemplate restTemplate;
    private MockRestServiceServer server;
    private ArifPayProperties props;
    private ArifPayGatewayAdapter adapter;

    @BeforeEach
    void setUp() {
        restTemplate = new RestTemplate();
        server = MockRestServiceServer.bindTo(restTemplate).build();
        props = new ArifPayProperties();
        props.setApiKey("test-key");
        props.setSandbox(false);
        adapter = new ArifPayGatewayAdapter(restTemplate, props, new ObjectMapper());
    }

    private GatewayInitRequest request() {
        return GatewayInitRequest.builder()
                .paymentReference("PAY-1-ABC")
                .amountMinor(15000L)
                .currency("ETB")
                .userEmail("u@example.com")
                .phone("251911223344")
                .successUrl("https://zeydrive.com/payment/return?ref=PAY-1-ABC")
                .cancelUrl("https://zeydrive.com/payment/return?ref=PAY-1-ABC&status=cancelled")
                .errorUrl("https://zeydrive.com/payment/return?ref=PAY-1-ABC&status=error")
                .callbackUrl("https://api.zeydrive.com/api/v1/webhooks/billing/arifpay?ref=PAY-1-ABC")
                .expiresAt(Instant.parse("2026-12-11T09:00:00Z"))
                .packageName("የ1 ወር ጥቅል")
                .build();
    }

    @Test
    void productionCheckoutPostsDocumentedBodyAndParsesSession() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-arifpay-key", "test-key"))
                .andExpect(jsonPath("$.nonce").value("PAY-1-ABC"))
                .andExpect(jsonPath("$.phone").value("251911223344"))
                .andExpect(jsonPath("$.email").value("u@example.com"))
                .andExpect(jsonPath("$.notifyUrl").value("https://api.zeydrive.com/api/v1/webhooks/billing/arifpay?ref=PAY-1-ABC"))
                .andExpect(jsonPath("$.successUrl").value("https://zeydrive.com/payment/return?ref=PAY-1-ABC"))
                .andExpect(jsonPath("$.errorUrl").exists())
                .andExpect(jsonPath("$.cancelUrl").exists())
                // 09:00Z is 12:00 in Addis Ababa (UTC+3), no offset in the string
                .andExpect(jsonPath("$.expireDate").value("2026-12-11T12:00:00"))
                .andExpect(jsonPath("$.items[0].name").value("የ1 ወር ጥቅል"))
                .andExpect(jsonPath("$.items[0].quantity").value(1))
                .andExpect(jsonPath("$.items[0].price").value(150.00))
                .andExpect(jsonPath("$.lang").value("EN"))
                .andExpect(jsonPath("$.amount").doesNotExist())
                .andExpect(jsonPath("$.paymentMethods").doesNotExist())
                .andExpect(jsonPath("$.beneficiaries").doesNotExist())
                .andRespond(withSuccess("{\"error\":false,\"msg\":\"Session created\",\"data\":"
                        + "{\"sessionId\":\"S-123\",\"paymentUrl\":\"https://checkout.arifpay.net/S-123\"}}", MediaType.APPLICATION_JSON));

        GatewayInitResponse r = adapter.initializeCheckout(request());
        server.verify();
        assertThat(r.getStatus()).isEqualTo("pending");
        assertThat(r.getGatewayReference()).isEqualTo("S-123");
        assertThat(r.getCheckoutUrl()).isEqualTo("https://checkout.arifpay.net/S-123");
    }

    @Test
    void sandboxUsesC2bPathTopLevelAmountAndSimModeAndAlternateFieldNames() {
        props.setSandbox(true);
        props.setSandboxSimMode("success");
        server.expect(requestTo("https://gateway.arifpay.org/api/sandbox/c2b/session"))
                .andExpect(header("x-arifpay-sim-mode", "SUCCESS"))
                .andExpect(jsonPath("$.amount").value(150.00))
                .andRespond(withSuccess("{\"data\":{\"SessionId\":\"SB-9\",\"approvalUrl\":\"https://sandbox/pay/SB-9\"}}",
                        MediaType.APPLICATION_JSON));
        GatewayInitResponse r = adapter.initializeCheckout(request());
        server.verify();
        assertThat(r.getGatewayReference()).isEqualTo("SB-9");
        assertThat(r.getCheckoutUrl()).isEqualTo("https://sandbox/pay/SB-9");
    }

    @Test
    void uuidIsAcceptedAsSessionId() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andRespond(withSuccess("{\"data\":{\"uuid\":\"U-1\",\"paymentUrl\":\"https://x\"}}", MediaType.APPLICATION_JSON));
        assertThat(adapter.initializeCheckout(request()).getGatewayReference()).isEqualTo("U-1");
    }

    @Test
    void errorEnvelopeOrHttpErrorOrMissingSessionFails() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andRespond(withSuccess("{\"error\":true,\"msg\":\"Invalid nonce\"}", MediaType.APPLICATION_JSON));
        GatewayInitResponse r1 = adapter.initializeCheckout(request());
        assertThat(r1.getStatus()).isEqualTo("failed");
        assertThat(r1.getMessage()).isEqualTo("Invalid nonce");

        server.reset();
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED).body("{\"msg\":\"Unauthorized\"}").contentType(MediaType.APPLICATION_JSON));
        assertThat(adapter.initializeCheckout(request()).getStatus()).isEqualTo("failed");

        server.reset();
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andRespond(withSuccess("{\"data\":{}}", MediaType.APPLICATION_JSON));
        assertThat(adapter.initializeCheckout(request()).getStatus()).isEqualTo("failed");
    }

    @Test
    void notConfiguredFailsWithoutHttp() {
        props.setApiKey("${ARIFPAY_API_KEY}");
        assertThat(adapter.isConfigured()).isFalse();
        assertThat(adapter.initializeCheckout(request()).getStatus()).isEqualTo("failed");
        server.verify();
    }

    @Test
    void telebirrDirectSendsPhoneToUssdEndpoint() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/telebirr-ussd/transfer/direct"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$.phone").value("251911223344"))
                .andExpect(jsonPath("$.nonce").value("PAY-1-ABC"))
                .andRespond(withSuccess("{\"data\":{\"sessionId\":\"T-1\"}}", MediaType.APPLICATION_JSON));
        GatewayInitResponse r = adapter.initializeTelebirrUssd(request());
        server.verify();
        assertThat(r.getStatus()).isEqualTo("pending");
        assertThat(r.getGatewayReference()).isEqualTo("T-1");
    }

    @Test
    void telebirrTwoStepCreatesSessionThenTransfers() {
        props.setTelebirrMode("two-step");
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session"))
                .andRespond(withSuccess("{\"data\":{\"sessionId\":\"S-2\",\"paymentUrl\":\"https://x\"}}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/telebirr-ussd/transfer"))
                .andExpect(jsonPath("$.sessionId").value("S-2"))
                .andExpect(jsonPath("$.phoneNumber").value("251911223344"))
                .andRespond(withSuccess("{\"error\":false}", MediaType.APPLICATION_JSON));
        GatewayInitResponse r = adapter.initializeTelebirrUssd(request());
        server.verify();
        assertThat(r.getGatewayReference()).isEqualTo("S-2");
        assertThat(r.getCheckoutUrl()).isNull();
    }

    @Test
    void telebirrWithoutPhoneFails() {
        GatewayInitRequest req = request();
        req.setPhone(null);
        assertThat(adapter.initializeTelebirrUssd(req).getStatus()).isEqualTo("failed");
    }

    @Test
    void statusSuccessParsesTransactionAndAmount() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session/S-123"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("x-arifpay-key", "test-key"))
                .andRespond(withSuccess("{\"error\":false,\"data\":{\"nonce\":\"PAY-1-ABC\",\"totalAmount\":150,"
                        + "\"transaction\":{\"transactionId\":\"TX-77\",\"transactionStatus\":\"SUCCESS\"}}}", MediaType.APPLICATION_JSON));
        GatewayPaymentStatus s = adapter.verifyPaymentStatus("S-123");
        server.verify();
        assertThat(s.getStatus()).isEqualTo("succeeded");
        assertThat(s.getRawStatus()).isEqualTo("SUCCESS");
        assertThat(s.getProviderTransactionId()).isEqualTo("TX-77");
        assertThat(s.getAmountMinor()).isEqualTo(15000L);
        assertThat(adapter.nonceOf(s.getRawResponse())).isEqualTo("PAY-1-ABC");
    }

    @Test
    void statusWithoutStatusFieldFallsBackToVerifyTransaction() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session/S-5"))
                .andRespond(withSuccess("{\"data\":{\"id\":5}}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://gateway.arifpay.net/api/verify/transaction?uuid=S-5"))
                .andRespond(withSuccess("{\"data\":{\"transactionStatus\":\"CANCELLED\"}}", MediaType.APPLICATION_JSON));
        GatewayPaymentStatus s = adapter.verifyPaymentStatus("S-5");
        server.verify();
        assertThat(s.getStatus()).isEqualTo("failed");
    }

    @Test
    void networkOrHttpErrorIsPendingNeverFailed() {
        server.expect(requestTo("https://gateway.arifpay.net/api/checkout/session/S-6"))
                .andRespond(withServerError());
        server.expect(requestTo("https://gateway.arifpay.net/api/verify/transaction?uuid=S-6"))
                .andRespond(withServerError());
        GatewayPaymentStatus s = adapter.verifyPaymentStatus("S-6");
        server.verify();
        assertThat(s.getStatus()).isEqualTo("pending");
    }

    @Test
    void statusMappingIsDefensive() {
        for (String ok : List.of("SUCCESS", "success", "COMPLETED", "PAID", "Successful")) {
            assertThat(ArifPayGatewayAdapter.mapStatus(ok)).as(ok).isEqualTo("succeeded");
        }
        for (String bad : List.of("FAILED", "CANCELLED", "canceled", "DECLINED")) {
            assertThat(ArifPayGatewayAdapter.mapStatus(bad)).as(bad).isEqualTo("failed");
        }
        assertThat(ArifPayGatewayAdapter.mapStatus("EXPIRED")).isEqualTo("expired");
        for (String p : List.of("PENDING", "INITIATED", "OPEN", "", "whatever")) {
            assertThat(ArifPayGatewayAdapter.mapStatus(p)).as(p).isEqualTo("pending");
        }
        assertThat(ArifPayGatewayAdapter.mapStatus(null)).isEqualTo("pending");
    }

    @Test
    void webhookSignatureIsNeverTrusted() {
        assertThat(adapter.verifySignature("{}", "anything")).isFalse();
    }
}
