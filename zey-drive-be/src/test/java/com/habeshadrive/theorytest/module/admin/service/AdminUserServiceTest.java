package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserRoleRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateUserStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.AdminUserDetailResponse;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private EntitlementRepository entitlementRepository;
    @Mock private UserJurisdictionRepository userJurisdictionRepository;
    @Mock private com.habeshadrive.theorytest.module.auth.service.RefreshSessionService refreshSessions;
    @InjectMocks private AdminUserService service;

    private final UUID admin = UUID.randomUUID();
    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).phoneNumber("251912345678").authProvider("phone").role("student").build();
        lenient().when(userRepository.findByIdAndDeletedAtIsNull(user.getId())).thenReturn(Optional.of(user));
        lenient().when(userRepository.save(any(User.class))).thenAnswer(i -> i.getArgument(0));
    }

    /** The database only accepts lowercase values; the back office used to send ADMIN and USER. */
    @ParameterizedTest
    @CsvSource({"co_owner,co_owner", "ADMIN,admin", "admin,admin", "DATA_ENTRY,data_entry", "USER,student", "student,student"})
    void storesRolesInTheFormTheDatabaseAccepts(String requested, String stored) {
        assertThat(service.updateUserRole(admin, user.getId(), new UpdateUserRoleRequest(requested)).getRole()).isEqualTo(stored);
        assertThat(user.getRole()).isEqualTo(stored);
    }

    @Test
    void refusesUnknownRolesGuestsAsStaffAndChangingYourOwnRole() {
        assertThatThrownBy(() -> service.updateUserRole(admin, user.getId(), new UpdateUserRoleRequest("MODERATOR")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.updateUserRole(user.getId(), user.getId(), new UpdateUserRoleRequest("admin")))
                .isInstanceOf(BadRequestException.class);
        user.setIsGuest(true);
        assertThatThrownBy(() -> service.updateUserRole(admin, user.getId(), new UpdateUserRoleRequest("data_entry")))
                .isInstanceOf(BadRequestException.class);
        verify(userRepository, never()).save(any());
    }

    @Test
    void deactivatesAndReactivates() {
        AdminUserDetailResponse off = service.updateUserStatus(admin, user.getId(), new UpdateUserStatusRequest(false));
        assertThat(off.getActive()).isFalse();
        assertThat(off.getDeactivatedAt()).isNotNull();
        assertThat(user.isDeactivated()).isTrue();
        verify(refreshSessions).revokeAll(user.getId()); // deactivating ends every sign-in session

        AdminUserDetailResponse on = service.updateUserStatus(admin, user.getId(), new UpdateUserStatusRequest(true));
        assertThat(on.getActive()).isTrue();
        assertThat(user.getDeactivatedAt()).isNull();
        verify(refreshSessions, times(1)).revokeAll(any()); // reactivating does not
    }

    @Test
    void anAdminCannotLockThemselvesOut() {
        assertThatThrownBy(() -> service.updateUserStatus(user.getId(), user.getId(), new UpdateUserStatusRequest(false)))
                .isInstanceOf(BadRequestException.class);
        assertThat(user.isDeactivated()).isFalse();
    }

    @Test
    void showsThePhoneNumber() {
        assertThat(service.getUserDetails(user.getId()).getPhoneNumber()).isEqualTo("251912345678");
    }
}
