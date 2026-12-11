package com.habeshadrive.theorytest.module.auth.util;

import com.habeshadrive.theorytest.common.exception.BadRequestException;

import java.util.regex.Pattern;

public final class EthiopianPhoneUtils {

    private static final Pattern ETHIOPIAN_CANONICAL = Pattern.compile("^251[79]\\d{8}$");

    private EthiopianPhoneUtils() {
    }

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BadRequestException("Phone number is required");
        }

        String digits = raw.replaceAll("[^0-9]", "");

        if (digits.startsWith("251")) {
            digits = digits.substring(3);
        } else if (digits.startsWith("0")) {
            digits = digits.substring(1);
        }

        if (digits.length() == 9 && (digits.startsWith("9") || digits.startsWith("7"))) {
            return "251" + digits;
        }

        if (digits.length() == 12 && digits.startsWith("251")) {
            return digits;
        }

        throw new BadRequestException("Invalid Ethiopian phone number. Only Ethiopian numbers starting with 09, 07, +2519, or +2517 are supported.");
    }

    public static boolean isValid(String canonical) {
        return canonical != null && ETHIOPIAN_CANONICAL.matcher(canonical).matches();
    }
}
