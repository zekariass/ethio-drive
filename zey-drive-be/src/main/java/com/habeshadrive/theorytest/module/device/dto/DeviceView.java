package com.habeshadrive.theorytest.module.device.dto;

import com.habeshadrive.theorytest.module.offline.domain.Device;

import java.time.Instant;
import java.util.UUID;

/** Admin/user view of a device. */
public record DeviceView(Long id, UUID deviceId, String platform, String model, String appVersion,
                         Instant firstSeen, Instant lastSeen, Instant revokedAt, String revokedReason,
                         boolean active) {
    public static DeviceView of(Device d) {
        return new DeviceView(d.getId(), d.getDeviceUuid(), d.getPlatform(), d.getModel(), d.getAppVersion(),
                d.getFirstSeen(), d.getLastSeen(), d.getRevokedAt(), d.getRevokedReason(), d.getRevokedAt() == null);
    }
}
