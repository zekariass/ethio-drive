package com.habeshadrive.theorytest.module.payment.gateway;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Recognises what a learner typed as the receipt number, so an obvious mistake (an email address, a CBE
 * number under Telebirr, an FT number without the account digits) is refused at once instead of becoming a
 * failed payment. The CBE shapes follow the Veritas source (src/utils/cbeReference.ts): only the old FT
 * number needs the last 8 digits of the payer's account; receipt links and the newer codes do not.
 * The app and the website apply the same rules before sending (receiptReference.ts in each).
 */
public final class ReceiptReference {

    private ReceiptReference() { }

    /** Refusal codes, sent as {@code error.details} of RECEIPT_DETAILS_INVALID. */
    public static final String NOT_A_RECEIPT_NUMBER = "not_a_receipt_number";
    public static final String IS_CBE = "receipt_is_cbe";
    public static final String IS_TELEBIRR = "receipt_is_telebirr";
    public static final String ACCOUNT_DIGITS_REQUIRED = "account_digits_required";

    private static final Pattern CBE_FT = Pattern.compile("(?i)FT[A-Z0-9]{10}");
    private static final Pattern CBE_OLD_LINK = Pattern.compile(
            "(?i)(https?://)?apps\\.cbe\\.com\\.et(:100)?/?\\?id=FT[A-Z0-9]{10}\\d{8}");
    private static final Pattern CBE_NEW_LINK = Pattern.compile("(?i)(https?://)?mbreciept\\.cbe\\.com\\.et/[A-Z0-9-]+/?");
    private static final Pattern CBE_NEW_CODE = Pattern.compile("(?i)(?!FT)[A-Z0-9-]{15,40}");
    private static final Pattern CBE_HOST = Pattern.compile("(?i).*\\bcbe\\.com\\.et\\b.*");
    /** Telebirr numbers are 10 characters today; a little room is left in case that changes. */
    private static final Pattern TELEBIRR = Pattern.compile("(?i)[A-Z0-9]{8,20}");
    private static final Pattern TELEBIRR_USUAL = Pattern.compile("(?i)(?!FT)[A-Z0-9]{10}");
    private static final Pattern EIGHT_DIGITS = Pattern.compile("\\d{8}");

    /** The older CBE transaction number (FT and 10 more characters): the only one that needs the account digits. */
    public static boolean isCbeFtNumber(String ref) {
        return CBE_FT.matcher(clean(ref)).matches();
    }

    private static boolean isCbe(String r) {
        return CBE_FT.matcher(r).matches() || CBE_HOST.matcher(r).matches();
    }

    /**
     * Null when the details can be checked, else a refusal code. Only Telebirr and CBE have known shapes;
     * other rails are left to the verifier.
     */
    public static String problem(String rail, String reference, String accountSuffix) {
        String r = clean(reference);
        String rl = rail == null ? "" : rail.trim().toUpperCase(Locale.ROOT);
        if ("TELEBIRR".equals(rl)) {
            if (isCbe(r)) return IS_CBE;
            return TELEBIRR.matcher(r).matches() ? null : NOT_A_RECEIPT_NUMBER;
        }
        if ("CBE".equals(rl)) {
            if (CBE_FT.matcher(r).matches()) {
                return EIGHT_DIGITS.matcher(digitsTyped(accountSuffix)).matches() ? null : ACCOUNT_DIGITS_REQUIRED;
            }
            if (CBE_OLD_LINK.matcher(r).matches() || CBE_NEW_LINK.matcher(r).matches() || CBE_NEW_CODE.matcher(r).matches()) {
                return null;
            }
            return TELEBIRR_USUAL.matcher(r).matches() ? IS_TELEBIRR : NOT_A_RECEIPT_NUMBER;
        }
        return null;
    }

    /** The reference in the form Veritas expects: FT numbers in capitals, links with https://; codes keep their case. */
    static String cbeForVerifier(String reference) {
        String r = clean(reference);
        if (r.regionMatches(true, 0, "FT", 0, 2)) return r.toUpperCase(Locale.ROOT);
        if (CBE_HOST.matcher(r).matches() && !r.regionMatches(true, 0, "http", 0, 4)) return "https://" + r;
        return r;
    }

    /** Receipts are often pasted with spaces or line breaks; none of the formats contains any. */
    private static String clean(String s) {
        return s == null ? "" : s.replaceAll("\\s+", "");
    }

    /** Spaces and dashes are fine between digits; letters are not ("FT263601" is the FT number, not an account). */
    private static String digitsTyped(String s) {
        return s == null ? "" : s.replaceAll("[\\s-]+", "");
    }
}
