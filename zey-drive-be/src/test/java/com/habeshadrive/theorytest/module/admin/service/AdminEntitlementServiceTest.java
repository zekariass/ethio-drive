package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.module.admin.dto.request.GrantEntitlementRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateEntitlementStatusRequest;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Manual grants must satisfy the entitlements table (billing period, status, one active per user). */
@ExtendWith(MockitoExtension.class)
class AdminEntitlementServiceTest {

    @Mock private EntitlementRepository entitlementRepository;
    @Mock private UserRepository userRepository;
    @Mock private JurisdictionRepository jurisdictionRepository;
    @Mock private UserJurisdictionRepository userJurisdictionRepository;
    @InjectMocks private AdminEntitlementService service;

    private final UUID userId = UUID.randomUUID();
    private final Jurisdiction et = Jurisdiction.builder().id(1L).code("ET").name("Ethiopia").build();

    @BeforeEach
    void setUp() {
        lenient().when(userRepository.findByIdAndDeletedAtIsNull(userId))
                .thenReturn(Optional.of(User.builder().id(userId).email("learner@example.test").build()));
        lenient().when(userJurisdictionRepository.findByUserId(userId))
                .thenReturn(List.of(UserJurisdiction.builder().userId(userId).jurisdiction(et).isActive(true).build()));
        lenient().when(entitlementRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private GrantEntitlementRequest grant(String type, Instant expiresAt) {
        return GrantEntitlementRequest.builder().userId(userId).type(type)
                .startsAt(Instant.now()).expiresAt(expiresAt).reason("support case").build();
    }

    @Test
    @DisplayName("A time-limited grant stores no billing period (the table refuses 'manual')")
    void timeLimitedGrant() {
        when(entitlementRepository.findActiveEntitlementIgnoringExpiration(userId, 1L)).thenReturn(Optional.empty());

        service.grantEntitlement(grant("subscription", Instant.now().plus(30, ChronoUnit.DAYS)));

        ArgumentCaptor<Entitlement> saved = ArgumentCaptor.forClass(Entitlement.class);
        verify(entitlementRepository).save(saved.capture());
        assertThat(saved.getValue().getBillingPeriod()).isNull();
        assertThat(saved.getValue().getPurchaseType()).isEqualTo("subscription");
        assertThat(saved.getValue().getStatus()).isEqualTo("active");
    }

    @Test
    @DisplayName("A lifetime grant has no end date")
    void lifetimeGrant() {
        when(entitlementRepository.findActiveEntitlementIgnoringExpiration(userId, 1L)).thenReturn(Optional.empty());

        service.grantEntitlement(grant("LIFETIME", Instant.now().plus(30, ChronoUnit.DAYS)));

        ArgumentCaptor<Entitlement> saved = ArgumentCaptor.forClass(Entitlement.class);
        verify(entitlementRepository).save(saved.capture());
        assertThat(saved.getValue().getBillingPeriod()).isEqualTo("lifetime");
        assertThat(saved.getValue().getPurchaseType()).isEqualTo("lifetime");
        assertThat(saved.getValue().getExpiresAt()).isNull();
    }

    @Test
    @DisplayName("Unknown types and a missing end date are refused with 400")
    void invalidGrants() {
        assertThatThrownBy(() -> service.grantEntitlement(grant("forever", null))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.grantEntitlement(grant("subscription", null))).isInstanceOf(BadRequestException.class);
        verify(entitlementRepository, never()).save(any());
    }

    @Test
    @DisplayName("A user with current access gets a 409, not a database error")
    void activeAccessConflicts() {
        Entitlement current = Entitlement.builder().id(7L).userId(userId).jurisdiction(et).status("active")
                .expiresAt(Instant.now().plus(5, ChronoUnit.DAYS)).build();
        when(entitlementRepository.findActiveEntitlementIgnoringExpiration(userId, 1L)).thenReturn(Optional.of(current));

        assertThatThrownBy(() -> service.grantEntitlement(grant("lifetime", null))).isInstanceOf(ConflictException.class);
        verify(entitlementRepository, never()).save(any());
    }

    @Test
    @DisplayName("An entitlement that ran out but was never marked is closed first, then the grant is made")
    void staleActiveIsClosed() {
        Entitlement stale = Entitlement.builder().id(7L).userId(userId).jurisdiction(et).status("active")
                .expiresAt(Instant.now().minus(5, ChronoUnit.DAYS)).build();
        when(entitlementRepository.findActiveEntitlementIgnoringExpiration(userId, 1L)).thenReturn(Optional.of(stale));

        service.grantEntitlement(grant("lifetime", null));

        assertThat(stale.getStatus()).isEqualTo("expired");
        verify(entitlementRepository).saveAndFlush(stale);
        verify(entitlementRepository).save(any());
    }

    @Test
    @DisplayName("Status changes accept only the table's values ('cancelled' is read as 'canceled')")
    void statusValues() {
        Entitlement e = Entitlement.builder().id(9L).userId(userId).jurisdiction(et).status("active").autoRenew(true).build();
        when(entitlementRepository.findById(9L)).thenReturn(Optional.of(e));

        service.updateEntitlementStatus(9L, UpdateEntitlementStatusRequest.builder().status("Cancelled").build());
        assertThat(e.getStatus()).isEqualTo("canceled");
        assertThat(e.getAutoRenew()).isFalse();

        assertThatThrownBy(() -> service.updateEntitlementStatus(9L, UpdateEntitlementStatusRequest.builder().status("paused").build()))
                .isInstanceOf(BadRequestException.class);
    }
}
