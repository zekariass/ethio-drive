package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.i18n.TranslationService;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.UpdateSubscriptionPackageRequest;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Day-based packages (period N_DAY, V11) next to the month-based ones. */
@ExtendWith(MockitoExtension.class)
class AdminSubscriptionPackageDaysTest {

    @Mock SubscriptionPackageRepository packageRepo;
    @Mock JurisdictionRepository jurisdictionRepo;
    @Mock TranslationService translationService;
    @InjectMocks AdminSubscriptionPackageService svc;

    @BeforeEach
    void setUp() {
        lenient().when(jurisdictionRepo.existsById(1L)).thenReturn(true);
        lenient().when(packageRepo.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    private static CreateSubscriptionPackageRequest req(String period, Short months, Short days) {
        return CreateSubscriptionPackageRequest.builder().jurisdictionId(1L).code("TEST_" + period)
                .amountMinor(500).period(period).durationMonths(months).durationDays(days)
                .name("Test").build();
    }

    @Test
    @DisplayName("7_DAY creates a 7-day package with no months, and it is not lifetime")
    void sevenDayPackage() {
        SubscriptionPackageResponse r = svc.createPackage(req("7_day", null, null));
        assertThat(r.getPeriod()).isEqualTo("7_DAY");
        assertThat(r.getDurationDays()).isEqualTo((short) 7);
        assertThat(r.getDurationMonths()).isNull();
        assertThat(r.getIsLifetime()).isFalse();
        assertThat(r.getPeriodDisplay()).isEqualTo("7 Days");
    }

    @Test
    @DisplayName("a day package refuses months, a wrong day count and more than 999 days")
    void dayPackageRules() {
        assertThatThrownBy(() -> svc.createPackage(req("7_DAY", (short) 1, null))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> svc.createPackage(req("7_DAY", null, (short) 6))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> svc.createPackage(req("1000_DAY", null, null))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> svc.createPackage(req("0_DAY", null, null))).isInstanceOf(BadRequestException.class);
        assertThat(svc.createPackage(req("1_DAY", null, (short) 1)).getDurationDays()).isEqualTo((short) 1);
    }

    @Test
    @DisplayName("month packages keep working and may not carry days")
    void monthPackagesUnchanged() {
        SubscriptionPackageResponse r = svc.createPackage(req("3_MONTH", (short) 3, null));
        assertThat(r.getDurationMonths()).isEqualTo((short) 3);
        assertThat(r.getDurationDays()).isNull();
        assertThatThrownBy(() -> svc.createPackage(req("3_MONTH", (short) 3, (short) 90))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> svc.createPackage(req("LIFETIME", null, (short) 1))).isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("editing a day package cannot give it months")
    void updateCannotAddMonthsToADayPackage() {
        SubscriptionPackage pkg = SubscriptionPackage.builder().id(4L).code("WEEK").period("7_DAY")
                .durationDays((short) 7).amountMinor(500).jurisdictionId(1L).isActive(true).build();
        when(packageRepo.findById(4L)).thenReturn(Optional.of(pkg));
        UpdateSubscriptionPackageRequest u = new UpdateSubscriptionPackageRequest();
        u.setDurationMonths((short) 1);
        assertThatThrownBy(() -> svc.updatePackage(4L, u)).isInstanceOf(BadRequestException.class);
    }
}
