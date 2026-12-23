package com.habeshadrive.theorytest.module.device.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.device.DeviceRevokedException;
import com.habeshadrive.theorytest.module.device.dto.DeviceView;
import com.habeshadrive.theorytest.module.offline.domain.Device;
import com.habeshadrive.theorytest.module.offline.repository.DeviceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Devices (CONTRACT §6): every lease/sync call upserts the row and bumps last_seen; the device limit
 * revokes the least recently seen device. A revoked device gets 403 DEVICE_REVOKED on its next lease
 * call, unless it reclaims (only for DEVICE_LIMIT revocations, never for ADMIN ones, and at most
 * {@code device.reclaims_per_30_days} times per account in any 30 days).
 * <p>
 * Every lease or sync call of a user takes the same per-user lock before its device row is touched, so two
 * new phones asking at the same moment are counted one after the other and cannot both get in.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DeviceService {

    public static final String REASON_LIMIT = "DEVICE_LIMIT";
    public static final String REASON_ADMIN = "ADMIN";
    /** The account already took a seat back too often; it waits or asks support. */
    public static final String REASON_RECLAIM_LIMIT = "RECLAIM_LIMIT";
    static final int DEFAULT_RECLAIMS_PER_30_DAYS = 3;

    private final DeviceRepository deviceRepository;
    private final JdbcTemplate jdbc;
    private final TransactionLocks transactionLocks;

    public static UUID parseDeviceId(String raw) {
        if (raw == null || raw.isBlank()) throw new BadRequestException("deviceId is required");
        try {
            return UUID.fromString(raw.trim());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("deviceId must be a UUID");
        }
    }

    /** Insert-or-touch (atomic), returning the managed entity. Platform/model/version are kept when null. */
    @Transactional
    public Device upsert(UUID userId, UUID deviceUuid, String platform, String model, String appVersion) {
        // Before any device row is locked (see the class comment); held until the lease or sync call ends.
        transactionLocks.lock("devices:" + userId);
        Long id = jdbc.queryForObject("""
                INSERT INTO devices (user_id, device_uuid, platform, model, app_version, first_seen, last_seen)
                VALUES (?, ?, ?, ?, ?, NOW(), NOW())
                ON CONFLICT (user_id, device_uuid) DO UPDATE SET
                    last_seen   = NOW(),
                    platform    = COALESCE(EXCLUDED.platform, devices.platform),
                    model       = COALESCE(EXCLUDED.model, devices.model),
                    app_version = COALESCE(EXCLUDED.app_version, devices.app_version)
                RETURNING id""", Long.class, userId, deviceUuid,
                trim(normalizePlatform(platform), 20), trim(model, 255), trim(appVersion, 50));
        return deviceRepository.findById(id).orElseThrow();
    }

    /**
     * For a call that upserted the device in an earlier transaction (sync push): takes the user's device lock
     * again and re-reads the device, so a revocation made in the meantime is seen.
     */
    @Transactional
    public Device relock(Device device) {
        transactionLocks.lock("devices:" + device.getUserId());
        return deviceRepository.findById(device.getId()).orElse(device);
    }

    /**
     * Throws DEVICE_REVOKED for a revoked device, or (when {@code reclaim} and the revocation came from the
     * device limit) reactivates it; the caller then re-applies the limit, which signs out another device.
     */
    @Transactional
    public Device ensureUsable(Device device, boolean reclaim) {
        if (device.getRevokedAt() == null) return device;
        if (reclaim && !REASON_ADMIN.equals(device.getRevokedReason())) {
            int allowed = reclaimsPer30Days();
            Integer recent = jdbc.queryForObject(
                    "SELECT count(*) FROM device_reclaims WHERE user_id = ? AND reclaimed_at > NOW() - INTERVAL '30 days'",
                    Integer.class, device.getUserId());
            if (recent != null && recent >= allowed) {
                log.info("Device {} of user {} may not reclaim: {} reclaims in 30 days", device.getDeviceUuid(),
                        device.getUserId(), recent);
                throw new DeviceRevokedException(
                        "This account has moved between devices too often. Try again later or contact support.",
                        REASON_RECLAIM_LIMIT);
            }
            jdbc.update("INSERT INTO device_reclaims (user_id, device_id) VALUES (?, ?)", device.getUserId(), device.getId());
            log.info("Device {} of user {} reclaimed after {}", device.getDeviceUuid(), device.getUserId(),
                    device.getRevokedReason());
            device.setRevokedAt(null);
            device.setRevokedReason(null);
            return deviceRepository.save(device);
        }
        throw new DeviceRevokedException(REASON_ADMIN.equals(device.getRevokedReason())
                ? "This device was signed out by support."
                : "This device was signed out because the account is used on other devices.",
                device.getRevokedReason());
    }

    /**
     * Keeps at most {@code maxDevices} active devices, revoking the least recently seen ones
     * (never {@code current}). Returns the revoked devices.
     */
    @Transactional
    public List<Device> enforceLimit(UUID userId, Long currentDeviceId, int maxDevices) {
        List<Device> active = deviceRepository.findByUserIdAndRevokedAtIsNullOrderByLastSeenDesc(userId);
        List<Device> revoked = new ArrayList<>();
        int max = Math.max(1, maxDevices);
        if (active.size() <= max) return revoked;
        List<Device> others = new ArrayList<>(active.stream().filter(d -> !d.getId().equals(currentDeviceId)).toList());
        // others is most-recent first; revoke from the end until within the limit
        int keepOthers = max - 1;
        for (int i = others.size() - 1; i >= keepOthers; i--) {
            revoked.add(revoke(others.get(i), REASON_LIMIT));
        }
        return revoked;
    }

    @Transactional
    public Device revoke(Device d, String reason) {
        Instant now = Instant.now();
        d.setRevokedAt(now);
        d.setRevokedReason(reason);
        jdbc.update("UPDATE entitlement_leases SET revoked_at = ? WHERE device_id = ? AND revoked_at IS NULL",
                java.sql.Timestamp.from(now), d.getId());
        log.info("Device {} (user {}) revoked: {}", d.getDeviceUuid(), d.getUserId(), reason);
        return deviceRepository.save(d);
    }

    // ------------------------------------------------------------------ admin

    @Transactional(readOnly = true)
    public List<DeviceView> listForUser(UUID userId) {
        return jdbc.query("SELECT id FROM devices WHERE user_id = ? ORDER BY revoked_at NULLS FIRST, last_seen DESC",
                        (rs, i) -> rs.getLong(1), userId)
                .stream().map(id -> DeviceView.of(deviceRepository.findById(id).orElseThrow())).toList();
    }

    @Transactional
    public DeviceView adminRevoke(Long deviceId) {
        Device d = deviceRepository.findById(deviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Device", "id", String.valueOf(deviceId)));
        if (d.getRevokedAt() == null || !REASON_ADMIN.equals(d.getRevokedReason())) {
            d = revoke(d, REASON_ADMIN);
        }
        return DeviceView.of(d);
    }

    @Transactional
    public DeviceView adminRestore(Long deviceId) {
        Device d = deviceRepository.findById(deviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Device", "id", String.valueOf(deviceId)));
        d.setRevokedAt(null);
        d.setRevokedReason(null);
        return DeviceView.of(deviceRepository.save(d));
    }

    private int reclaimsPer30Days() {
        String v = jdbc.query("SELECT value FROM system_config WHERE name = 'device.reclaims_per_30_days' ORDER BY id LIMIT 1",
                rs -> rs.next() ? rs.getString(1) : null);
        if (v == null) return DEFAULT_RECLAIMS_PER_30_DAYS;
        try {
            return Math.max(0, Integer.parseInt(v.trim()));
        } catch (NumberFormatException e) {
            return DEFAULT_RECLAIMS_PER_30_DAYS;
        }
    }

    static String normalizePlatform(String p) {
        if (p == null || p.isBlank()) return null;
        return p.trim().toLowerCase();
    }

    private static String trim(String s, int max) {
        if (s == null) return null;
        s = s.trim();
        if (s.isEmpty()) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
