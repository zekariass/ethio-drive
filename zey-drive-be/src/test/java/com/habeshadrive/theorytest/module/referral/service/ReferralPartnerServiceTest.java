package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import com.habeshadrive.theorytest.module.referral.dto.ReferralDtos.*;
import com.habeshadrive.theorytest.module.referral.repository.ReferralCommissionRepository;
import com.habeshadrive.theorytest.module.referral.repository.ReferralPartnerRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReferralPartnerServiceTest {

    @Mock ReferralPartnerRepository partners;
    @Mock ReferralCommissionRepository commissions;
    @Mock SubscriptionPackageRepository packages;
    @Mock UserRepository users;
    @Mock PaymentRepository payments;
    @Mock TransactionLocks locks;

    ReferralPartnerService svc;
    User user;
    static final UUID ME = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        var referral = new ReferralService(partners, commissions, payments, mock(JdbcTemplate.class));
        svc = new ReferralPartnerService(partners, commissions, packages, users, referral, locks);
        user = User.builder().id(ME).email("partner@example.test").isGuest(false).build();
        lenient().when(users.findByIdAndDeletedAtIsNull(ME)).thenReturn(Optional.of(user));
        lenient().when(partners.save(any())).thenAnswer(i -> {
            ReferralPartner p = i.getArgument(0);
            if (p.getId() == null) p.setId(11L);
            return p;
        });
        lenient().when(commissions.findByPartnerIdOrderByCreatedAtDesc(any())).thenReturn(List.of());
        lenient().when(commissions.totalsFor(any())).thenReturn(List.of());
    }

    private ApplyRequest apply(String name, String code) {
        return ApplyRequest.builder().displayName(name).partnerType("Influencer").phone("0911000000")
                .socialLink("https://tiktok.com/@x").note("I teach on TikTok").preferredCode(code).build();
    }

    private ReferralPartner saved() {
        ArgumentCaptor<ReferralPartner> cap = ArgumentCaptor.forClass(ReferralPartner.class);
        verify(partners).save(cap.capture());
        return cap.getValue();
    }

    @Test
    void applyingCreatesAPendingPartnerWithACodeFromTheName() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty(), Optional.of(ReferralPartner.builder().id(11L)
                .userId(ME).code("ABEBEDRI123").displayName("x").build()));
        svc.apply(ME, apply("Abebe Driving School", null));
        ReferralPartner p = saved();
        assertThat(p.getStatus()).isEqualTo(ReferralPartner.PENDING);
        assertThat(p.getUserId()).isEqualTo(ME);
        assertThat(p.getPartnerType()).isEqualTo("influencer");
        assertThat(p.getCode()).matches("ABEBEDRI\\d{3}");
        assertThat(p.getEmail()).isEqualTo("partner@example.test"); // from the account when not given
        assertThat(p.getApplicationNote()).isEqualTo("I teach on TikTok");
        verify(locks).lock("referral-partner:" + ME);
    }

    @Test
    void aNameWithoutLatinLettersGetsAZdCode() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty());
        svc.apply(ME, apply("አበበ በቀለ", null));
        assertThat(saved().getCode()).matches("ZD\\d{6}");
    }

    @Test
    void aPreferredCodeIsUsedWhenFree() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty());
        when(partners.findByCode("SELAM")).thenReturn(Optional.empty());
        svc.apply(ME, apply("Selam", "selam"));
        assertThat(saved().getCode()).isEqualTo("SELAM");
        verify(locks).lock("referral-code:SELAM");
    }

    @Test
    void aTakenOrMalformedCodeIsRefused() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty());
        when(partners.findByCode("SELAM")).thenReturn(Optional.of(ReferralPartner.builder().id(99L).code("SELAM").build()));
        assertThatThrownBy(() -> svc.apply(ME, apply("Selam", "SELAM"))).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> svc.apply(ME, apply("Selam", "ab"))).isInstanceOf(BadRequestException.class);
        verify(partners, never()).save(any());
    }

    @Test
    void anUnknownTypeIsRefused() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty());
        ApplyRequest r = apply("Selam", null);
        r.setPartnerType("celebrity");
        assertThatThrownBy(() -> svc.apply(ME, r)).isInstanceOf(BadRequestException.class);
    }

    @Test
    void guestsMustCreateAnAccountFirst() {
        user.setIsGuest(true);
        assertThatThrownBy(() -> svc.apply(ME, apply("Selam", null))).isInstanceOf(BadRequestException.class);
        verify(partners, never()).save(any());
    }

    @Test
    void oneApplicationPerAccount() {
        when(partners.findByUserId(ME)).thenReturn(Optional.of(ReferralPartner.builder().id(11L).userId(ME)
                .code("SELAM").status(ReferralPartner.SUSPENDED).build()));
        assertThatThrownBy(() -> svc.apply(ME, apply("Selam", null))).isInstanceOf(ConflictException.class);
    }

    @Test
    void aRejectedApplicantMayApplyAgainAndKeepsTheirCode() {
        ReferralPartner old = ReferralPartner.builder().id(11L).userId(ME).code("SELAM").displayName("Old")
                .status(ReferralPartner.REJECTED).build();
        when(partners.findByUserId(ME)).thenReturn(Optional.of(old));
        svc.apply(ME, apply("Selam Driving", null));
        ReferralPartner p = saved();
        assertThat(p.getId()).isEqualTo(11L);
        assertThat(p.getStatus()).isEqualTo(ReferralPartner.PENDING);
        assertThat(p.getCode()).isEqualTo("SELAM");
        assertThat(p.getDisplayName()).isEqualTo("Selam Driving");
    }

    @Test
    void aPartnerMayNotChangeTheirRatesOrCodeThemselves() {
        ReferralPartner p = ReferralPartner.builder().id(11L).userId(ME).code("SELAM").displayName("Selam")
                .status(ReferralPartner.APPROVED).commissionPercent(BigDecimal.TEN).build();
        when(partners.findByUserId(ME)).thenReturn(Optional.of(p));
        Me me = svc.updateSelf(ME, SelfUpdateRequest.builder().payoutDetails("Telebirr 0911000000").build());
        assertThat(me.getPartner().getPayoutDetails()).isEqualTo("Telebirr 0911000000");
        assertThat(me.getPartner().getCode()).isEqualTo("SELAM");
        assertThat(me.getPartner().getStatus()).isEqualTo(ReferralPartner.APPROVED);
    }

    @Test
    void meWithoutAnApplicationHasNoPartner() {
        when(partners.findByUserId(ME)).thenReturn(Optional.empty());
        Me me = svc.me(ME);
        assertThat(me.getPartner()).isNull();
        assertThat(me.getCommissions()).isEmpty();
    }

    @Test
    void statsCountOwedAndPaidButNotCancelled() {
        Stats s = ReferralPartnerService.stats(List.of(
                new Object[]{11L, "owed", 3L, 15000L},
                new Object[]{11L, "paid", 2L, 9000L},
                new Object[]{11L, "cancelled", 1L, 5000L}));
        assertThat(s.getStudents()).isEqualTo(5);
        assertThat(s.getOwedMinor()).isEqualTo(15000);
        assertThat(s.getPaidMinor()).isEqualTo(9000);
    }

    @Test
    void codeInfoShowsOnlyApprovedPartners() {
        ReferralPartner p = ReferralPartner.builder().id(11L).code("SELAM").displayName("Selam")
                .status(ReferralPartner.PENDING).discountPercent(BigDecimal.TEN).build();
        when(partners.findByCode("SELAM")).thenReturn(Optional.of(p));
        CodeInfo pending = svc.codeInfo("selam");
        assertThat(pending.isValid()).isFalse();
        assertThat(pending.getDisplayName()).isNull();
        p.setStatus(ReferralPartner.APPROVED);
        CodeInfo ok = svc.codeInfo("selam");
        assertThat(ok.isValid()).isTrue();
        assertThat(ok.getDisplayName()).isEqualTo("Selam");
        assertThat(svc.codeInfo("አ").isValid()).isFalse();
    }

    @Test
    void quoteExplainsWhyACodeCannotBeUsed() {
        SubscriptionPackage pkg = SubscriptionPackage.builder().id(2L).amountMinor(60000).currency("ETB").build();
        when(packages.findById(2L)).thenReturn(Optional.of(pkg));
        when(partners.findByCode("SELAM")).thenReturn(Optional.of(ReferralPartner.builder().id(11L).userId(ME)
                .code("SELAM").displayName("Selam").status(ReferralPartner.APPROVED).discountPercent(BigDecimal.TEN).build()));
        QuoteView own = svc.quote(ME, "SELAM", 2L);
        assertThat(own.isValid()).isFalse();
        assertThat(own.getReason()).isEqualTo(ReferralService.OWN_CODE);
        assertThat(own.getPayableMinor()).isEqualTo(60000);

        QuoteView other = svc.quote(UUID.randomUUID(), "SELAM", 2L);
        assertThat(other.isValid()).isTrue();
        assertThat(other.getPayableMinor()).isEqualTo(54000);
        assertThat(other.getDiscountMinor()).isEqualTo(6000);
        assertThat(other.getPartnerName()).isEqualTo("Selam");
    }
}
