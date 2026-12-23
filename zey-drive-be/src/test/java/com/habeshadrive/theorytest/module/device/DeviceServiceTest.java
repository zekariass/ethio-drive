package com.habeshadrive.theorytest.module.device;

import com.habeshadrive.theorytest.common.util.TransactionLocks;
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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DeviceServiceTest {

    @Mock DeviceRepository repo;
    @Mock JdbcTemplate jdbc;
    @Mock TransactionLocks locks;

    static final UUID USER = UUID.randomUUID();

    private static Device dev(long id, int minutesAgo) {
        return Device.builder().id(id).userId(USER).deviceUuid(UUID.randomUUID())
                .lastSeen(Instant.now().minusSeconds(minutesAgo * 60L)).build();
    }

    @Test
    void limitRevokesLeastRecentlySeenButNeverTheCurrentDevice() {
        DeviceService svc = new DeviceService(repo, jdbc, locks);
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
        DeviceService svc = new DeviceService(repo, jdbc, locks);
        when(repo.findByUserIdAndRevokedAtIsNullOrderByLastSeenDesc(USER)).thenReturn(List.of(dev(1, 0), dev(2, 1)));
        assertThat(svc.enforceLimit(USER, 1L, 2)).isEmpty();
        verify(repo, never()).save(any());
    }

    @Test
    void revokedDeviceIsRejectedUnlessItReclaimsALimitRevocation() {
        DeviceService svc = new DeviceService(repo, jdbc, locks);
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

    @Test
    void reclaimIsRefusedOnceTheAccountReclaimedTooOftenIn30Days() {
        DeviceService svc = new DeviceService(repo, jdbc, locks);
        Device d = dev(1, 0);
        d.setRevokedAt(Instant.now());
        d.setRevokedReason(DeviceService.REASON_LIMIT);
        when(jdbc.queryForObject(anyString(), eq(Integer.class), any(UUID.class))).thenReturn(3);
        assertThatThrownBy(() -> svc.ensureUsable(d, true))
                .isInstanceOf(DeviceRevokedException.class)
                .extracting(e -> ((DeviceRevokedException) e).getReason())
                .isEqualTo(DeviceService.REASON_RECLAIM_LIMIT);
        assertThat(d.getRevokedAt()).isNotNull();
        verify(repo, never()).save(any());
    }

    @Test
    void aReclaimIsRecorded() {
        DeviceService svc = new DeviceService(repo, jdbc, locks);
        Device d = dev(1, 0);
        d.setRevokedAt(Instant.now());
        d.setRevokedReason(DeviceService.REASON_LIMIT);
        when(jdbc.queryForObject(anyString(), eq(Integer.class), any(UUID.class))).thenReturn(2);
        when(repo.save(any())).thenAnswer(i -> i.getArgument(0));
        assertThat(svc.ensureUsable(d, true).getRevokedAt()).isNull();
        verify(jdbc).update(eq("INSERT INTO device_reclaims (user_id, device_id) VALUES (?, ?)"), eq(USER), eq(1L));
    }

    @Test
    void upsertTakesTheUsersDeviceLockFirst() {
        DeviceService svc = new DeviceService(repo, jdbc, locks);
        UUID deviceUuid = UUID.randomUUID();
        when(jdbc.queryForObject(anyString(), eq(Long.class), any(), any(), any(), any(), any())).thenReturn(7L);
        when(repo.findById(7L)).thenReturn(java.util.Optional.of(dev(7, 0)));
        svc.upsert(USER, deviceUuid, "android", "Pixel", "1.0.2");
        var order = inOrder(locks, jdbc);
        order.verify(locks).lock("devices:" + USER);
        order.verify(jdbc).queryForObject(anyString(), eq(Long.class), any(), any(), any(), any(), any());
    }
}
