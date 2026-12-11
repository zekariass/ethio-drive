package com.habeshadrive.theorytest.module.auth.util;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("EthiopianPhoneUtils normalization and validation")
class EthiopianPhoneUtilsTest {

    @Nested
    @DisplayName("normalize()")
    class Normalize {

        @ParameterizedTest(name = "{0} -> {1}")
        @CsvSource({
                "0912345678,  251912345678",
                "912345678,   251912345678",
                "251912345678,251912345678",
                "+251912345678,251912345678",
                "0712345678,  251712345678",
                "712345678,   251712345678",
                "251712345678,251712345678",
                "+251712345678,251712345678",
                " 0912345678 ,251912345678",
                "+251 912 345 678,251912345678",
        })
        void shouldNormalizeValidEthiopianNumbers(String input, String expected) {
            assertThat(EthiopianPhoneUtils.normalize(input)).isEqualTo(expected);
        }

        @ParameterizedTest
        @ValueSource(strings = {
                "",
                "   ",
                "12345",
                "2519123456",
                "251812345678",
                "2519123456789",
                "+251812345678",
                "0812345678",
                "251612345678"
        })
        void shouldRejectInvalidNumbers(String input) {
            assertThatThrownBy(() -> EthiopianPhoneUtils.normalize(input))
                    .isInstanceOf(BadRequestException.class);
        }

        @Test
        void shouldRejectNull() {
            assertThatThrownBy(() -> EthiopianPhoneUtils.normalize(null))
                    .isInstanceOf(BadRequestException.class);
        }

        @Test
        void shouldRejectNonEthiopianCountryCode() {
            assertThatThrownBy(() -> EthiopianPhoneUtils.normalize("+1234567890"))
                    .isInstanceOf(BadRequestException.class);
        }
    }

    @Nested
    @DisplayName("isValid()")
    class IsValid {

        @Test
        void shouldReturnTrueForCanonicalEthiopianNumber() {
            assertThat(EthiopianPhoneUtils.isValid("251912345678")).isTrue();
            assertThat(EthiopianPhoneUtils.isValid("251712345678")).isTrue();
        }

        @Test
        void shouldReturnFalseForNonCanonical() {
            assertThat(EthiopianPhoneUtils.isValid("0912345678")).isFalse();
            assertThat(EthiopianPhoneUtils.isValid("+251912345678")).isFalse();
            assertThat(EthiopianPhoneUtils.isValid(null)).isFalse();
            assertThat(EthiopianPhoneUtils.isValid("251812345678")).isFalse();
        }
    }
}
