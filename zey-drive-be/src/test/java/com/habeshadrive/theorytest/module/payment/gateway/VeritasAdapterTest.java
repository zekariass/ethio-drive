package com.habeshadrive.theorytest.module.payment.gateway;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.payment.config.VeritasProperties;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;

import java.math.BigDecimal;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** Response shapes follow github.com/Vixen878/verifier-api (the Veritas API). */
class VeritasAdapterTest {

    private final VeritasAdapter adapter =
            new VeritasAdapter(new RestTemplateBuilder(), new ObjectMapper(), new VeritasProperties());

    @Test
    void newerCbeReceiptCodesAndLinksKeepTheirCase() {
        for (String ref : new String[] {"aB3dEf9Gh2Jk", "https://mbreciept.cbe.com.et/aB3dEf9Gh2"}) {
            var call = adapter.buildCall(new VeritasAdapter.Submission("CBE", " " + ref + " ", null, null));
            assertThat(call.body()).containsEntry("reference", ref);
        }
    }

    @Test
    void accountDigitsGoOnlyWithAnFtNumber() {
        String oldLink = "https://apps.cbe.com.et:100/?id=FT24123ABCDE12345678";
        for (String ref : new String[] {oldLink, "https://mbreciept.cbe.com.et/aB3dEf9Gh2", "aB3dEf9Gh2Jk4Lm"}) {
            var call = adapter.buildCall(new VeritasAdapter.Submission("CBE", ref, "87654321", null));
            assertThat(call.body()).as(ref).containsOnlyKeys("reference");
        }
        // A link copied without https:// is completed: Veritas refuses it otherwise.
        assertThat(adapter.buildCall(new VeritasAdapter.Submission("CBE", "mbreciept.cbe.com.et/aB3dEf9Gh2", null, null)).body())
                .containsEntry("reference", "https://mbreciept.cbe.com.et/aB3dEf9Gh2");
    }

    @Test
    void buildsTheRouteAndBodyPerRail() {
        var cbe = adapter.buildCall(new VeritasAdapter.Submission("CBE", " ft24123abc ", "1234-5678", null));
        assertThat(cbe.path()).isEqualTo("/verify-cbe");
        assertThat(cbe.body()).containsEntry("reference", "FT24123ABC").containsEntry("accountSuffix", "12345678");

        var birr = adapter.buildCall(new VeritasAdapter.Submission("CBE_BIRR", "ab12", null, "0911 223344"));
        assertThat(birr.path()).isEqualTo("/verify-cbebirr");
        assertThat(birr.body()).containsEntry("receiptNumber", "AB12").containsEntry("phoneNumber", "251911223344");

        assertThat(adapter.buildCall(new VeritasAdapter.Submission("TELEBIRR", "chk1", null, null)).path())
                .isEqualTo("/verify-telebirr");
        assertThat(adapter.buildCall(new VeritasAdapter.Submission("MPESA", "x1", null, null)).path())
                .isEqualTo("/verify-mpesa");
    }

    @Test
    void telebirrSuccessIsWrappedInData() {
        String body = """
            {"success":true,"data":{"payerName":"Abebe K","payerTelebirrNo":"2519****1111",
             "creditedPartyName":"Zey Drive","creditedPartyAccountNo":"2519****5678",
             "transactionStatus":"Completed","receiptNo":"CHK1A2B3C4","paymentDate":"16-06-2025 14:32:11",
             "settledAmount":"1,250.00 Birr","serviceFee":"0 Birr","totalPaidAmount":"1,250.00 Birr"}}
            """;
        NormalizedVerifyEtResult r = adapter.normalise("TELEBIRR", "chk1a2b3c4", 200, body);
        assertThat(r.isSuccessful()).isTrue();
        assertThat(r.effectiveSettledAmount()).isEqualByComparingTo(new BigDecimal("1250.00"));
        assertThat(r.getReceiverAccount()).isEqualTo("2519****5678");
        assertThat(r.getReceiverName()).isEqualTo("Zey Drive");
        assertThat(r.canonicalTransactionId()).isEqualTo("CHK1A2B3C4");
        // 14:32 in Addis Ababa (UTC+3) is 11:32 UTC
        assertThat(r.getProviderTransactionAt()).isEqualTo(Instant.parse("2025-06-16T11:32:11Z"));
    }

    @Test
    void cbeSuccessHasTopLevelFields() {
        String body = """
            {"success":true,"payer":"Abebe Kebede","payerAccount":"1****1111","receiver":"Zey Drive Plc",
             "receiverAccount":"1****5678","amount":600,"date":"2025-06-16T08:00:00.000Z","reference":"FT25167ABCDE"}
            """;
        NormalizedVerifyEtResult r = adapter.normalise("CBE", "FT25167ABCDE", 200, body);
        assertThat(r.isSuccessful()).isTrue();
        assertThat(r.effectiveSettledAmount()).isEqualByComparingTo("600");
        assertThat(r.getReceiverAccount()).isEqualTo("1****5678");
        assertThat(r.getProviderTransactionAt()).isEqualTo(Instant.parse("2025-06-16T08:00:00Z"));
    }

    @Test
    void cbeBirrReceiptHasNoSuccessFlag() {
        String body = """
            {"customerName":"Abebe","debitAccount":"251911111111","creditAccount":"251922225678","receiverName":"Zey Drive",
             "transactionStatus":"Completed","receiptNumber":"ABC1234567","transactionDate":"2025-06-16 09:15:00",
             "amount":"600.00","paidAmount":"600.00"}
            """;
        NormalizedVerifyEtResult r = adapter.normalise("CBE_BIRR", "abc1234567", 200, body);
        assertThat(r.isSuccessful()).isTrue();
        assertThat(r.getReceiverAccount()).isEqualTo("251922225678");
        assertThat(r.canonicalTransactionId()).isEqualTo("ABC1234567");
    }

    @Test
    void failuresAndHttpErrorsAreNotSuccessful() {
        NormalizedVerifyEtResult notFound = adapter.normalise("TELEBIRR", "X", 404,
                "{\"success\":false,\"error\":\"Receipt not found or could not be processed.\"}");
        assertThat(notFound.isSuccessful()).isFalse();
        assertThat(notFound.isTerminal()).isTrue();
        assertThat(notFound.getErrorCode()).isEqualTo("receipt_not_found");

        // Some adapters say "no" with HTTP 200
        NormalizedVerifyEtResult soft = adapter.normalise("CBE_BIRR", "X", 200, "{\"success\":false,\"error\":\"nope\"}");
        assertThat(soft.isSuccessful()).isFalse();
        assertThat(soft.getErrorCode()).isEqualTo("receipt_not_verified");

        NormalizedVerifyEtResult credits = adapter.normalise("CBE", "X", 402, "{\"success\":false}");
        assertThat(VeritasAdapter.isVerifierProblem(credits.getErrorCode())).isTrue();
        assertThat(VeritasAdapter.isVerifierProblem(adapter.normalise("CBE", "X", 502, "oops").getErrorCode())).isTrue();
    }

    @Test
    void incompleteTransactionIsRejected() {
        String body = "{\"success\":true,\"data\":{\"transactionStatus\":\"Pending\",\"receiptNo\":\"R1\",\"settledAmount\":\"10 Birr\"}}";
        NormalizedVerifyEtResult r = adapter.normalise("TELEBIRR", "R1", 200, body);
        assertThat(r.isSuccessful()).isFalse();
        assertThat(r.getErrorCode()).isEqualTo("transaction_not_completed");
    }

    @Test
    void unknownDateFormatGivesNullNotAnError() {
        assertThat(adapter.parseDate("sometime yesterday")).isNull();
        assertThat(adapter.parseDate("6/16/2025, 2:32:11 PM")).isEqualTo(Instant.parse("2025-06-16T11:32:11Z"));
    }
}
