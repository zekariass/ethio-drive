package com.habeshadrive.theorytest.module.payment.gateway;

import com.habeshadrive.theorytest.module.payment.domain.PaymentReceivingAccount;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReceivingAccountMatcherTest {

    private static PaymentReceivingAccount acc(String holder, String account, String phone) {
        return PaymentReceivingAccount.builder().accountHolderName(holder).accountNumber(account).phoneNumber(phone).build();
    }

    private final List<PaymentReceivingAccount> ours = List.of(
            acc("Zey Drive PLC", "1000123455678", null),
            acc("Zey Drive PLC", null, "0922225678"));

    @Test
    void exactAndMaskedNumbersMatch() {
        assertThat(ReceivingAccountMatcher.match("1000123455678", null, ours).isStrictlyMatched()).isTrue();
        assertThat(ReceivingAccountMatcher.match("1****5678", "Zey Drive PLC", ours).isStrictlyMatched()).isTrue();
        assertThat(ReceivingAccountMatcher.match("2519****5678", "ZEY DRIVE plc", ours).isStrictlyMatched()).isTrue();
        assertThat(ReceivingAccountMatcher.match("251922225678", null, ours).isStrictlyMatched()).isTrue();
    }

    @Test
    void maskedNumberWithoutMatchingNameNeedsReview() {
        // Only the last 4 digits of a masked phone really count: a stranger's number can look like ours.
        for (String name : new String[] {null, "Someone Else"}) {
            SettlementAccountMatch m = ReceivingAccountMatcher.match("2519****5678", name, ours);
            assertThat(m.getMatched()).isTrue();
            assertThat(m.getRequiresReview()).isTrue();
            assertThat(m.isStrictlyMatched()).isFalse();
            assertThat(m.getReason()).isEqualTo("receiver_masked_name_unconfirmed");
        }
    }

    @Test
    void otherSpellingsOfOurNameAreOurName() {
        for (String receipt : new String[] {
                "Estifanos Dawit Tessema", "ESTIPHANOS DAWIT TESEMA", "Estifanos Dawit", "Estiphanos Dawid Tessema"}) {
            assertThat(ReceivingAccountMatcher.namesMatch(receipt, "Estiphanos Dawit Tessema")).as(receipt).isTrue();
        }
        SettlementAccountMatch m = ReceivingAccountMatcher.match("2519****5678", "Estifanos Dawit Tessema",
                List.of(acc("Estiphanos Dawit Tessema", null, "0922225678")));
        assertThat(m.isStrictlyMatched()).isTrue();
        assertThat(m.getRequiresReview()).isFalse();
    }

    @Test
    void differentPeopleAreNotOurName() {
        for (String receipt : new String[] {
                "Estifanos Samuel Tessema", "Dawit Estifanos Tessema", "Abel Dawit Tessema", "Estifanos", "Meron Dawit",
                "Estifanosa Dawita Tessema", "Eyob Taye Abebe", "", "እስጢፋኖስ ዳዊት ተሰማ"}) {
            assertThat(ReceivingAccountMatcher.namesMatch(receipt, "Estiphanos Dawit Tessema")).as(receipt).isFalse();
        }
        // Short words must be the same: one letter makes another name.
        assertThat(ReceivingAccountMatcher.namesMatch("Adel Kebede", "Abel Kebede")).isFalse();
    }

    @Test
    void someoneElsesAccountDoesNotMatch() {
        SettlementAccountMatch m = ReceivingAccountMatcher.match("1****9999", "Zey Drive PLC", ours);
        assertThat(m.getMatched()).isFalse();
        assertThat(m.getReason()).isEqualTo("receiver_account_mismatch");
        assertThat(ReceivingAccountMatcher.match("2519****9999", null, ours).getMatched()).isFalse();
    }

    @Test
    void tooFewVisibleDigitsDoNotMatch() {
        assertThat(ReceivingAccountMatcher.numberMatches("1****8", "1000123455678")).isFalse();
    }

    @Test
    void nameOnlyMatchNeedsReview() {
        SettlementAccountMatch m = ReceivingAccountMatcher.match(null, "ZEY DRIVE plc", ours);
        assertThat(m.getMatched()).isTrue();
        assertThat(m.getRequiresReview()).isTrue();
        assertThat(m.isStrictlyMatched()).isFalse();
        assertThat(ReceivingAccountMatcher.match(null, "Someone Else", ours).getMatched()).isFalse();
    }

    @Test
    void noAccountsConfiguredNeverMatches() {
        assertThat(ReceivingAccountMatcher.match("1****5678", null, List.of()).getMatched()).isFalse();
    }
}
