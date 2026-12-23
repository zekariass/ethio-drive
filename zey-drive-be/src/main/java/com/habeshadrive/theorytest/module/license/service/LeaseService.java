package com.habeshadrive.theorytest.module.license.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.habeshadrive.theorytest.module.device.service.DeviceService;
import com.habeshadrive.theorytest.module.license.dto.LeaseRequest;
import com.habeshadrive.theorytest.module.license.dto.LeaseResponse;
import com.habeshadrive.theorytest.module.offline.domain.Device;
import com.habeshadrive.theorytest.module.offline.domain.EntitlementLease;
import com.habeshadrive.theorytest.module.offline.repository.EntitlementLeaseRepository;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.subscription.service.EntitlementService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Issues the signed offline lease (CONTRACT §6).
 * <pre>
 * premium:  lease_until = min(entitlement expiry, now + (package.offline_lease_days
 *                              ?? (LIFETIME ? lease.lifetime_days(60) : lease.default_days(14))))
 * free:     lease_until = now + lease.free_days (30); premium = false, ent = []
 * </pre>
 * The device limit (package.max_devices ?? device.default_max = 2) applies only while the user is
 * premium, since it exists to stop paid access being shared.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LeaseService {

    static final int DEFAULT_LEASE_DAYS = 14;
    static final int DEFAULT_LIFETIME_LEASE_DAYS = 60;
    static final int DEFAULT_FREE_LEASE_DAYS = 30;
    static final int DEFAULT_MAX_DEVICES = 2;

    private final DeviceService deviceService;
    private final EntitlementService entitlementService;
    private final EntitlementLeaseRepository leaseRepository;
    private final LicenseKeyService keyService;
    private final JdbcTemplate jdbc;

    /** Plain mapper: the token payload must not depend on the app's global Jackson settings. */
    private static final ObjectMapper PAYLOAD_MAPPER = new ObjectMapper();

    /** POST /license/lease. Throws DeviceRevokedException (403 DEVICE_REVOKED) for a revoked device. */
    @Transactional
    public LeaseResponse issue(UUID userId, LeaseRequest req) {
        UUID deviceUuid = DeviceService.parseDeviceId(req.getDeviceId());
        Device device = deviceService.upsert(userId, deviceUuid, req.getPlatform(), req.getModel(), req.getAppVersion());
        device = deviceService.ensureUsable(device, Boolean.TRUE.equals(req.getReclaim()));
        return issueFor(userId, device);
    }

    /**
     * Lease for a device that is already upserted (sync push). Returns null for a revoked device
     * instead of throwing, so the sync result still reaches the client.
     */
    @Transactional
    public LeaseResponse issueIfUsable(UUID userId, Device device) {
        device = deviceService.relock(device);
        if (device.getRevokedAt() != null) return null;
        return issueFor(userId, device);
    }

    private LeaseResponse issueFor(UUID userId, Device device) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Optional<Entitlement> ent = entitlementService.activeEntitlement(userId);
        boolean premium = ent.isPresent();

        List<Map<String, Object>> entList = new ArrayList<>();
        Instant leaseUntil;
        String packageCode = null;
        if (premium) {
            Entitlement e = ent.get();
            SubscriptionPackage pkg = e.getSubscriptionPackage();
            packageCode = pkg != null ? pkg.getCode() : (e.getLocalPriceCode() != null ? e.getLocalPriceCode() : e.getBillingPeriod());
            boolean lifetime = e.getExpiresAt() == null || "lifetime".equalsIgnoreCase(e.getPurchaseType());
            int days = pkg != null && pkg.getOfflineLeaseDays() != null && pkg.getOfflineLeaseDays() > 0
                    ? pkg.getOfflineLeaseDays()
                    : (lifetime ? config("lease.lifetime_days", DEFAULT_LIFETIME_LEASE_DAYS)
                                : config("lease.default_days", DEFAULT_LEASE_DAYS));
            leaseUntil = now.plus(Duration.ofDays(days));
            if (e.getExpiresAt() != null && e.getExpiresAt().isBefore(leaseUntil)) {
                leaseUntil = e.getExpiresAt().truncatedTo(ChronoUnit.SECONDS);
            }
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("pkg", packageCode);
            entry.put("exp", e.getExpiresAt() == null ? null : e.getExpiresAt().truncatedTo(ChronoUnit.SECONDS).toString());
            if (pkg != null && pkg.getLicenceCategoryScope() != null && !pkg.getLicenceCategoryScope().isEmpty()) {
                entry.put("lc", pkg.getLicenceCategoryScope());
            }
            entList.add(entry);

            int maxDevices = pkg != null && pkg.getMaxDevices() != null && pkg.getMaxDevices() > 0
                    ? pkg.getMaxDevices() : config("device.default_max", DEFAULT_MAX_DEVICES);
            deviceService.enforceLimit(userId, device.getId(), maxDevices);
        } else {
            leaseUntil = now.plus(Duration.ofDays(config("lease.free_days", DEFAULT_FREE_LEASE_DAYS)));
        }

        Map<String, Object> free = new LinkedHashMap<>();
        free.put("topicIds", entitlementService.freeTopicIds());
        free.put("bookIds", entitlementService.freeBookIds());
        free.put("mockTests", entitlementService.freeMockTestsAllowed());
        free.put("mockTestsUsed", entitlementService.freeMockTestsUsed(userId));

        UUID jti = UUID.randomUUID();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", userId.toString());
        payload.put("did", device.getDeviceUuid().toString());
        payload.put("premium", premium);
        payload.put("ent", entList);
        payload.put("free", free);
        payload.put("iat", now.getEpochSecond());
        payload.put("lease_until", leaseUntil.getEpochSecond());
        payload.put("srv_time", now.getEpochSecond());
        payload.put("jti", jti.toString());

        String token;
        try {
            token = keyService.sign(PAYLOAD_MAPPER.writeValueAsString(payload));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("cannot serialize lease", e);
        }

        leaseRepository.save(EntitlementLease.builder()
                .userId(userId)
                .device(device)
                .premium(premium)
                .keyId(keyService.keyId())
                .issuedAt(now)
                .leaseUntil(leaseUntil)
                .jti(jti)
                .packageCode(packageCode)
                .build());

        return LeaseResponse.builder()
                .token(token)
                .keyId(keyService.keyId())
                .serverTime(now)
                .leaseUntil(leaseUntil)
                .premium(premium)
                .build();
    }

    private int config(String name, int fallback) {
        String v = jdbc.query("SELECT value FROM system_config WHERE name = ? ORDER BY id LIMIT 1",
                rs -> rs.next() ? rs.getString(1) : null, name);
        if (v == null) return fallback;
        try {
            int n = Integer.parseInt(v.trim());
            return n > 0 ? n : fallback;
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
