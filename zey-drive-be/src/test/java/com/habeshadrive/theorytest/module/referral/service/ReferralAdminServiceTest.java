package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import com.habeshadrive.theorytest.module.referral.domain.ReferralCommission;
import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import com.habeshadrive.theorytest.module.referral.dto.ReferralDtos.*;
import com.habeshadrive.theorytest.module.referral.repository.ReferralCommissionRepository;
import com.habeshadrive.theorytest.module.referral.repository.ReferralPartnerRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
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
class ReferralAdminServiceTest {

    @Mock ReferralPartnerRepository partners;
    @Mock ReferralCommissionRepository commissions;
    @Mock PaymentRepository payments;
    @Mock UserRepository users;
    @Mock SubscriptionPackageRepository packages;
    @Mock TransactionLocks locks;

    ReferralAdminService svc;
    ReferralPartner partner;
    static final UUID ADMIN = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        var referral = new ReferralService(partners, commissions, payments, mock(JdbcTemplate.class));
        var partnerService = new ReferralPartnerService(partners, commissions, packages, users, referral, locks);
        svc = new ReferralAdminService(partners, commissions, payments, users, partnerService, locks);
        partner = ReferralPartner.builder().id(5L).code("ABEBE123").displayName("Abebe")
                .status(ReferralPartner.PENDING).build();
        lenient().when(partners.findById(5L)).thenReturn(Optional.of(partner));
        lenient().when(partners.save(any())).thenAnswer(i -> {
            ReferralPartner p = i.getArgument(0);
            if (p.getId() == null) { p.setId(6L); lenient().when(partners.findById(6L)).thenReturn(Optional.of(p)); }
            return p;
        });
        lenient().when(commissions.totalsFor(any())).thenReturn(List.of());
        lenient().when(commissions.saveAll(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(commissions.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    private PartnerWrite write(String name) {
        return PartnerWrite.builder().displayName(name).partnerType("school")
                .commissionPercent(new BigDecimal("15")).discountPercent(new BigDecimal("5")).build();
    }

    @Test
    void theListWorksWhenNoPartnerHasALinkedAccount() {
        when(partners.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(partner));
        assertThat(svc.listPartners(null)).singleElement()
                .satisfies(p -> assertThat(p.getUserEmail()).isNull());
    }

    // ---------- partners ----------

    @Test
    void anAdminCanAddAnApprovedPartnerDirectly() {
        PartnerWrite w = write("Selam School");
        w.setStatus("approved");
        w.setCode("selam");
        PartnerAdmin out = svc.createPartner(ADMIN, w);
        assertThat(out.getStatus()).isEqualTo(ReferralPartner.APPROVED);
        assertThat(out.getCode()).isEqualTo("SELAM");
        assertThat(out.getPartnerType()).isEqualTo("school");
        assertThat(out.getCommissionPercent()).isEqualByComparingTo("15");
        assertThat(out.getDiscountPercent()).isEqualByComparingTo("5");
        assertThat(out.getApprovedAt()).isNotNull();
    }

    @Test
    void aNewPartnerIsPendingOrApprovedOnly() {
        PartnerWrite w = write("Selam");
        w.setStatus("suspended");
        assertThatThrownBy(() -> svc.createPartner(ADMIN, w)).isInstanceOf(BadRequestException.class);
        w.setStatus("weird");
        assertThatThrownBy(() -> svc.createPartner(ADMIN, w)).isInstanceOf(BadRequestException.class);
    }

    @Test
    void linkingAnAccountThatIsAlreadyAPartnerIsRefused() {
        User u = User.builder().id(UUID.randomUUID()).email("x@example.test").build();
        when(users.findActiveByEmailIgnoreCase("x@example.test")).thenReturn(Optional.of(u));
        when(partners.findByUserId(u.getId())).thenReturn(Optional.of(ReferralPartner.builder().id(99L).code("OTHER").build()));
        PartnerWrite w = write("Selam");
        w.setUserEmail("x@example.test");
        assertThatThrownBy(() -> svc.createPartner(ADMIN, w)).isInstanceOf(ConflictException.class);
    }

    @Test
    void theCodeIsFixedOncePaymentsUsedIt() {
        when(payments.countByReferralPartnerId(5L)).thenReturn(1L);
        PartnerWrite w = write("Abebe");
        w.setCode("NEWCODE");
        assertThatThrownBy(() -> svc.updatePartner(5L, w)).isInstanceOf(ConflictException.class);
        assertThat(partner.getCode()).isEqualTo("ABEBE123");
    }

    @Test
    void theCodeCanChangeBeforeAnyPayment() {
        when(payments.countByReferralPartnerId(5L)).thenReturn(0L);
        PartnerWrite w = write("Abebe");
        w.setCode("newcode");
        PartnerAdmin out = svc.updatePartner(5L, w);
        assertThat(out.getCode()).isEqualTo("NEWCODE");
        assertThat(out.getCommissionPercent()).isEqualByComparingTo("15");
    }

    @Test
    void approvingRecordsWhoAndWhenSuspendingKeepsIt() {
        PartnerAdmin approved = svc.setStatus(ADMIN, 5L, "APPROVED");
        assertThat(approved.getStatus()).isEqualTo(ReferralPartner.APPROVED);
        assertThat(partner.getApprovedBy()).isEqualTo(ADMIN);
        var when = partner.getApprovedAt();
        assertThat(when).isNotNull();

        PartnerAdmin suspended = svc.setStatus(UUID.randomUUID(), 5L, "suspended");
        assertThat(suspended.getStatus()).isEqualTo(ReferralPartner.SUSPENDED);
        assertThat(partner.getApprovedBy()).isEqualTo(ADMIN);
        assertThat(partner.getApprovedAt()).isEqualTo(when);
        assertThatThrownBy(() -> svc.setStatus(ADMIN, 5L, "gone")).isInstanceOf(BadRequestException.class);
    }

    // ---------- commissions ----------

    private ReferralCommission commission(long id, String status) {
        return ReferralCommission.builder().id(id).partnerId(5L).paymentId(100L + id).learnerUserId(UUID.randomUUID())
                .baseAmountMinor(50000L).commissionPercent(BigDecimal.TEN).commissionMinor(5000L).status(status).build();
    }

    @Test
    void markPaidRecordsThePayout() {
        var a = commission(1, ReferralCommission.OWED);
        var b = commission(2, ReferralCommission.OWED);
        when(commissions.lockByIdIn(any())).thenReturn(List.of(a, b));
        List<CommissionAdmin> out = svc.markPaid(ADMIN, List.of(1L, 2L, 2L), " TB-778 ");
        assertThat(out).hasSize(2).allMatch(c -> "paid".equals(c.getStatus()) && "TB-778".equals(c.getPayoutReference()));
        assertThat(a.getPaidBy()).isEqualTo(ADMIN);
        assertThat(a.getPaidAt()).isNotNull();
    }

    @Test
    void markPaidRefusesWhenAnyIsNotOwedAndChangesNothing() {
        var a = commission(1, ReferralCommission.OWED);
        var b = commission(2, ReferralCommission.PAID);
        when(commissions.lockByIdIn(any())).thenReturn(List.of(a, b));
        assertThatThrownBy(() -> svc.markPaid(ADMIN, List.of(1L, 2L), "TB-1")).isInstanceOf(ConflictException.class);
        assertThat(a.getStatus()).isEqualTo(ReferralCommission.OWED);
        verify(commissions, never()).saveAll(any());
    }

    @Test
    void markPaidRefusesUnknownIds() {
        when(commissions.lockByIdIn(any())).thenReturn(List.of(commission(1, ReferralCommission.OWED)));
        assertThatThrownBy(() -> svc.markPaid(ADMIN, List.of(1L, 9L), "TB-1"))
                .isInstanceOf(ResourceNotFoundException.class).hasMessageContaining("9");
    }

    @Test
    void onlyAnOwedCommissionCanBeCancelled() {
        var owed = commission(1, ReferralCommission.OWED);
        when(commissions.lockByIdIn(any())).thenReturn(List.of(owed));
        CommissionAdmin out = svc.cancel(1L, " refund ");
        assertThat(out.getStatus()).isEqualTo(ReferralCommission.CANCELLED);
        assertThat(out.getCancelReason()).isEqualTo("refund");

        when(commissions.lockByIdIn(any())).thenReturn(List.of(commission(2, ReferralCommission.PAID)));
        assertThatThrownBy(() -> svc.cancel(2L, "late")).isInstanceOf(ConflictException.class);
    }
}
