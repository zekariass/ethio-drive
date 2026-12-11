package com.habeshadrive.theorytest.module.device;

import com.habeshadrive.theorytest.module.device.service.DeviceService;
import com.habeshadrive.theorytest.module.offline.domain.Device;
import com.habeshadrive.theorytest.module.offline.repository.DeviceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DeviceServiceTest {

    @Mock DeviceRepository repo;
    @Mock JdbcTemplate jdbc;

    static final UUID USER = UUID.randomUUID();

    private static Device dev(long id, int minutesAgo) {
        return Device.builder().id(id).userId(USER).deviceUuid(UUID.randomUUID())
                .lastSeen(Instant.now().minusSeconds(minutesAgo * 60L)).build();
    }

    @Test
    void limitRevokesLeastRecentlySeenButNeverTheCurrentDevice() {
        DeviceService svc = new DeviceService(repo, jdbc);
        Device current = dev(3, 0), recent = dev(1, 5), old = dev(2, 500);
        when(repo.findByUserIdAndRevokedAtIsNullOrderByLastSeenDesc(USER)).thenReturn(List.of(current, recent, old));
        when(repo.save(any())).thenAnswer(i -> i.getArgument(0));
        List<Device> revoked = svc.enforceLimit(USER, 3L, 2);
        assertThat(revoked).containsExactly(old);
        assertThat(old.getRevokedAt()).isNotNull();
        assertThat(old.getRevokedReason()).isEqualTo(DeviceService.REASON_LIMIT);
        assertThat(current.getRevokedAt()).isNull();
        assertThat(recent.getRevokedAt()).isNull();
    }

    @Test
    void withinLimitNothingIsRevoked() {
        DeviceService svc = new DeviceService(repo, jdbc);
        when(repo.findByUserIdAndRevokedAtIsNullOrderByLastSeenDesc(USER)).thenReturn(List.of(dev(1, 0), dev(2, 1)));
        assertThat(svc.enforceLimit(USER, 1L, 2)).isEmpty();
        verify(repo, never()).save(any());
    }

    @Test
    void revokedDeviceIsRejectedUnlessItReclaimsALimitRevocation() {
        DeviceService svc = new DeviceService(repo, jdbc);
        Device d = dev(1, 0);
        d.setRevokedAt(Instant.now());
        d.setRevokedReason(DeviceService.REASON_LIMIT);
        assertThatThrownBy(() -> svc.ensureUsable(d, false)).isInstanceOf(DeviceRevokedException.class);
        when(repo.save(any())).thenAnswer(i -> i.getArgument(0));
        assertThat(svc.ensureUsable(d, true).getRevokedAt()).isNull();

        Device byAdmin = dev(2, 0);
        byAdmin.setRevokedAt(Instant.now());
        byAdmin.setRevokedReason(DeviceService.REASON_ADMIN);
        assertThatThrownBy(() -> svc.ensureUsable(byAdmin, true)).isInstanceOf(DeviceRevokedException.class);
    }
}
