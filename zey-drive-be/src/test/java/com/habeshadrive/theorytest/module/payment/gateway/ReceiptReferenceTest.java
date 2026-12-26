package com.habeshadrive.theorytest.module.payment.gateway;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

/** The same cases are in receiptReference.test.ts of the app: keep them equal. */
class ReceiptReferenceTest {

    @ParameterizedTest(name = "{0} {1} [{2}] -> {3}")
    @CsvSource(nullValues = "ok", value = {
            // Telebirr
            "TELEBIRR, DLN4XK2Q7P, '', ok",
            "TELEBIRR, ' dln4xk 2q7p ', '', ok",
            "TELEBIRR, someone@example.com, '', not_a_receipt_number",
            "TELEBIRR, 1234, '', not_a_receipt_number",
            "TELEBIRR, FT24123ABCDE, '', receipt_is_cbe",
            "TELEBIRR, https://mbreciept.cbe.com.et/aB3dEf9Gh2, '', receipt_is_cbe",
            // CBE: the old FT number needs 8 digits
            "CBE, FT24123ABCDE, 12345678, ok",
            "CBE, ft24123abcde, 1234 5678, ok",
            "CBE, FT24123ABCDE, '', account_digits_required",
            "CBE, FT24123ABCDE, 1234567, account_digits_required",
            "CBE, FT24123ABCDE, FT241234, account_digits_required",
            // CBE: links and the new code do not
            "CBE, https://apps.cbe.com.et:100/?id=FT24123ABCDE12345678, '', ok",
            "CBE, https://mbreciept.cbe.com.et/aB3dEf9Gh2, '', ok",
            "CBE, mbreciept.cbe.com.et/aB3dEf9Gh2, '', ok",
            "CBE, aB3dEf9Gh2Jk4Lm, '', ok",
            "CBE, 3f2a1b4c-5d6e-7f80-91a2-b3c4d5e6f708, '', ok",
            // CBE: everything else
            "CBE, DLN4XK2Q7P, '', receipt_is_telebirr",
            "CBE, someone@example.com, '', not_a_receipt_number",
            "CBE, FT24123ABC, 12345678, not_a_receipt_number",
            "CBE, FT24123ABCDEF, 12345678, not_a_receipt_number",
            "CBE, https://example.com/aB3dEf9Gh2, '', not_a_receipt_number",
            // Rails without a known shape are left to the verifier
            "CBE_BIRR, anything, '', ok",
            "ok, anything, '', ok",
    })
    void recognisesWhatWasTyped(String rail, String reference, String suffix, String expected) {
        assertThat(ReceiptReference.problem(rail, reference, suffix)).isEqualTo(expected);
    }
}
