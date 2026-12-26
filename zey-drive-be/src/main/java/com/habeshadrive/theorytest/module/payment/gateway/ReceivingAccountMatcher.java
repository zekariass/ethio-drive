package com.habeshadrive.theorytest.module.payment.gateway;

import com.habeshadrive.theorytest.module.payment.domain.PaymentReceivingAccount;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Checks that the credited party on a verified receipt is one of our receiving accounts.
 * Receipts often mask numbers ("1***1234", "2519****1234"): a masked value matches when the
 * visible start and end match and at least 4 digits are visible.
 */
public final class ReceivingAccountMatcher {

    private ReceivingAccountMatcher() { }

    public static SettlementAccountMatch match(String receiverAccount, String receiverName,
                                               List<PaymentReceivingAccount> accounts) {
        if (accounts == null || accounts.isEmpty()) {
            return SettlementAccountMatch.builder().matched(false).ambiguous(false)
                    .matchConfidence("none").reason("no_receiving_accounts_configured").candidateCount(0).build();
        }

        if (receiverAccount != null && !receiverAccount.isBlank()) {
            boolean masked = receiverAccount.contains("*");
            List<PaymentReceivingAccount> hits = new ArrayList<>();
            for (PaymentReceivingAccount a : accounts) {
                if (numberMatches(receiverAccount, a.getAccountNumber())
                        || numberMatches(receiverAccount, a.getPhoneNumber())) {
                    hits.add(a);
                }
            }
            if (!hits.isEmpty() && masked && !hits.stream().anyMatch(a -> namesMatch(receiverName, a.getAccountHolderName()))) {
                // A masked phone shows little more than its last 4 digits (every number starts 2519), so a
                // stranger's number can look like ours. Without the holder name agreeing, an admin confirms.
                return SettlementAccountMatch.builder().matched(true).ambiguous(false)
                        .matchConfidence("medium").matchType("masked_account").candidateCount(1)
                        .reason("receiver_masked_name_unconfirmed").requiresReview(true).build();
            }
            if (!hits.isEmpty()) {
                // Several hits are all ours (e.g. two numbers with the same masked form): the money reached us.
                return SettlementAccountMatch.builder().matched(true).ambiguous(false)
                        .matchConfidence(masked ? "high" : "exact")
                        .matchType(masked ? "masked_account" : "account")
                        .candidateCount(1).reason("receiver_account_matched").requiresReview(false).build();
            }
            return SettlementAccountMatch.builder().matched(false).ambiguous(false)
                    .matchConfidence("none").matchType("account").candidateCount(0)
                    .reason("receiver_account_mismatch").build();
        }

        // No account number on the receipt (e.g. Dashen): fall back to the name, and let an admin confirm.
        if (receiverName != null && !receiverName.isBlank()) {
            for (PaymentReceivingAccount a : accounts) {
                if (namesMatch(receiverName, a.getAccountHolderName())) {
                    return SettlementAccountMatch.builder().matched(true).ambiguous(false)
                            .matchConfidence("medium").matchType("name").candidateCount(1)
                            .reason("receiver_name_only").requiresReview(true).build();
                }
            }
            return SettlementAccountMatch.builder().matched(false).ambiguous(false)
                    .matchConfidence("none").matchType("name").candidateCount(0)
                    .reason("receiver_name_mismatch").build();
        }

        return SettlementAccountMatch.builder().matched(true).ambiguous(false)
                .matchConfidence("low").matchType("none").candidateCount(0)
                .reason("receiver_not_on_receipt").requiresReview(true).build();
    }

    /** Compares a receipt number (possibly masked) with one of ours. Phones compare in 251 form. */
    static boolean numberMatches(String verified, String ours) {
        if (verified == null || ours == null || ours.isBlank()) return false;
        String v = verified.replaceAll("[^0-9*]", "");
        String o = ours.replaceAll("[^0-9]", "");
        if (v.replace("*", "").isEmpty() || o.isEmpty()) return false;

        if (looksLikePhone(v) && looksLikePhone(o)) {
            v = normalisePhone(v);
            o = normalisePhone(o);
        }
        if (!v.contains("*")) return v.equals(o);

        String prefix = v.substring(0, v.indexOf('*'));
        String suffix = v.substring(v.lastIndexOf('*') + 1);
        if (prefix.length() + suffix.length() < 4) return false;
        return o.length() >= prefix.length() + suffix.length() && o.startsWith(prefix) && o.endsWith(suffix);
    }

    private static boolean looksLikePhone(String digits) {
        String d = digits.replace("*", "");
        return digits.startsWith("2519") || digits.startsWith("2517") || digits.startsWith("09")
                || digits.startsWith("07") || ((digits.startsWith("9") || digits.startsWith("7")) && d.length() <= 9);
    }

    /** 0911..., 911..., +251911... -> 251911... (masks are kept). */
    static String normalisePhone(String digits) {
        if (digits.startsWith("251")) return digits;
        if (digits.startsWith("0")) return "251" + digits.substring(1);
        if (digits.startsWith("9") || digits.startsWith("7")) return "251" + digits;
        return digits;
    }

    static boolean namesMatch(String a, String b) {
        String x = normaliseName(a);
        String y = normaliseName(b);
        if (x.isEmpty() || y.isEmpty()) return false;
        return x.equals(y) || (x.length() >= 6 && y.contains(x)) || (y.length() >= 6 && x.contains(y))
                || sameNameSpelledDifferently(x.split(" "), y.split(" "));
    }

    /**
     * Ethiopian names have several Latin spellings (Estifanos / Estiphanos, Tessema / Tesema). Two names are the same
     * person's when at least two words are compared in order, each word is the same or one letter apart, and at
     * least one word is the same. A name left with a different word ("Abel" for "Dawit") does not match.
     */
    private static boolean sameNameSpelledDifferently(String[] a, String[] b) {
        int n = Math.min(a.length, b.length);
        if (n < 2) return false;
        int same = 0;
        int different = 0;
        for (int i = 0; i < n; i++) {
            String p = foldSpelling(a[i]);
            String q = foldSpelling(b[i]);
            if (p.equals(q)) same++;
            else if (Math.min(p.length(), q.length()) >= 5 && oneLetterApart(p, q)) different++;
            else return false;
        }
        return same >= 1 && different <= 1;
    }

    /** ph = f, q and ck = k, and doubled letters count once. */
    private static String foldSpelling(String word) {
        return word.replace("ph", "f").replace("ck", "k").replace('q', 'k').replaceAll("(.)\\1+", "$1");
    }

    /** One letter added, left out or changed. */
    private static boolean oneLetterApart(String a, String b) {
        if (Math.abs(a.length() - b.length()) > 1) return false;
        int i = 0;
        while (i < Math.min(a.length(), b.length()) && a.charAt(i) == b.charAt(i)) i++;
        String restA = a.substring(i);
        String restB = b.substring(i);
        if (a.length() == b.length()) return restA.substring(1).equals(restB.substring(1));
        return a.length() > b.length() ? restA.substring(1).equals(restB) : restB.substring(1).equals(restA);
    }

    private static String normaliseName(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        return n.replaceAll("[^\\p{L}\\p{N}]+", " ").trim().replaceAll("\\s+", " ");
    }
}
