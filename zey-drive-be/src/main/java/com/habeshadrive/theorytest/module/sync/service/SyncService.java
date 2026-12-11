package com.habeshadrive.theorytest.module.sync.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.device.dto.DeviceView;
import com.habeshadrive.theorytest.module.device.service.DeviceService;
import com.habeshadrive.theorytest.module.license.dto.LeaseResponse;
import com.habeshadrive.theorytest.module.license.service.LeaseService;
import com.habeshadrive.theorytest.module.offline.domain.Device;
import com.habeshadrive.theorytest.module.subscription.service.EntitlementService;
import com.habeshadrive.theorytest.module.sync.dto.SyncPullResponse;
import com.habeshadrive.theorytest.module.sync.dto.SyncPushRequest;
import com.habeshadrive.theorytest.module.sync.dto.SyncPushResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Offline sync (CONTRACT §7). */
@Service
@RequiredArgsConstructor
@Slf4j
public class SyncService {

    public static final int MAX_BATCH = 500;
    static final int PULL_LIMIT = 5000;

    private final SyncEventApplier applier;
    private final DeviceService deviceService;
    private final LeaseService leaseService;
    private final EntitlementService entitlementService;
    private final JdbcTemplate jdbc;

    public SyncPushResponse push(UUID userId, SyncPushRequest req) {
        if (req == null) throw new BadRequestException("body is required");
        List<SyncPushRequest.Event> events = req.getEvents() == null ? List.of() : req.getEvents();
        if (events.size() > MAX_BATCH) {
            throw new BadRequestException("BATCH_TOO_LARGE: at most " + MAX_BATCH + " events per push");
        }
        UUID deviceUuid = DeviceService.parseDeviceId(req.getDeviceId());
        Device device = deviceService.upsert(userId, deviceUuid, null, null, null);

        SyncPushResponse resp = SyncPushResponse.builder().build();
        Set<String> seenInBatch = new HashSet<>();
        for (SyncPushRequest.Event e : events) {
            if (e == null) continue;
            if (e.getId() != null && !seenInBatch.add(e.getId())) {
                // the same id twice in one batch: the first one decides
                continue;
            }
            try {
                SyncEventApplier.Outcome o = applier.apply(userId, device.getId(), e);
                if (o.accepted()) resp.getAccepted().add(o.id());
                else resp.getRejected().add(new SyncPushResponse.Rejection(o.id(), o.reason()));
            } catch (Exception ex) {
                log.error("Sync event {} ({}) failed for user {}: {}", e.getId(), e.getType(), userId, ex.getMessage(), ex);
                resp.getFailed().add(new SyncPushResponse.Rejection(e.getId(), "RETRY_LATER"));
            }
        }

        try {
            LeaseResponse lease = leaseService.issueIfUsable(userId, device);
            resp.setLease(lease);
            if (lease == null) resp.setDeviceRevoked(true);
        } catch (Exception ex) {
            log.error("Lease after sync failed for user {}: {}", userId, ex.getMessage(), ex);
        }
        resp.setServerTime(Instant.now());
        if (!events.isEmpty()) {
            log.info("Sync push user={} device={} events={} accepted={} rejected={} failed={}", userId, deviceUuid,
                    events.size(), resp.getAccepted().size(), resp.getRejected().size(), resp.getFailed().size());
        }
        return resp;
    }

    public SyncPullResponse pull(UUID userId, String sinceRaw, String deviceIdRaw) {
        Instant serverTime = jdbc.queryForObject("SELECT NOW()", Timestamp.class).toInstant();
        if (deviceIdRaw != null && !deviceIdRaw.isBlank()) {
            touchDevice(userId, deviceIdRaw);
        }
        Instant since;
        try {
            since = sinceRaw == null || sinceRaw.isBlank() ? Instant.EPOCH : Instant.parse(sinceRaw.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("since must be an ISO-8601 instant");
        }
        Timestamp s = Timestamp.from(since);

        List<SyncPullResponse.Flag> flags = new ArrayList<>(jdbc.query(
                "SELECT question_id, updated_at FROM question_flags WHERE user_id = ? AND updated_at > ? ORDER BY updated_at LIMIT " + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.Flag(rs.getLong(1), true, rs.getTimestamp(2).toInstant()), userId, s));
        flags.addAll(jdbc.query(
                "SELECT entity_id, deleted_at FROM sync_tombstones WHERE user_id = ? AND entity = 'FLAG' AND deleted_at > ? ORDER BY deleted_at LIMIT " + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.Flag(rs.getLong(1), false, rs.getTimestamp(2).toInstant()), userId, s));

        List<SyncPullResponse.Bookmark> bookmarks = new ArrayList<>(jdbc.query(
                "SELECT book_section_id, updated_at FROM section_bookmarks WHERE user_id = ? AND updated_at > ? ORDER BY updated_at LIMIT " + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.Bookmark(rs.getLong(1), true, rs.getTimestamp(2).toInstant()), userId, s));
        bookmarks.addAll(jdbc.query(
                "SELECT entity_id, deleted_at FROM sync_tombstones WHERE user_id = ? AND entity = 'BOOKMARK' AND deleted_at > ? ORDER BY deleted_at LIMIT " + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.Bookmark(rs.getLong(1), false, rs.getTimestamp(2).toInstant()), userId, s));

        List<SyncPullResponse.Progress> progress = jdbc.query(
                "SELECT book_section_id, progress, completed, updated_at FROM reading_progress WHERE user_id = ? AND updated_at > ? ORDER BY updated_at LIMIT " + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.Progress(rs.getLong(1), rs.getDouble(2), rs.getBoolean(3),
                        rs.getTimestamp(4).toInstant()), userId, s);

        List<SyncPullResponse.MockTestResult> mocks = jdbc.query("""
                SELECT id, client_session_id, licence_category_id, correct_answers, passed, total_questions,
                       passing_score, COALESCE(completed_at, updated_at)
                FROM mock_tests WHERE user_id = ? AND status = 'completed' AND updated_at > ?
                ORDER BY updated_at LIMIT\s""" + PULL_LIMIT,
                (rs, i) -> new SyncPullResponse.MockTestResult(
                        rs.getString(2) != null ? rs.getString(2) : String.valueOf(rs.getLong(1)),
                        rs.getLong(1), rs.getLong(3), rs.getInt(4), rs.getBoolean(5), rs.getInt(6), rs.getInt(7),
                        rs.getTimestamp(8).toInstant()), userId, s);

        return new SyncPullResponse(serverTime, flags, bookmarks, progress, mocks);
    }

    private void touchDevice(UUID userId, String deviceIdRaw) {
        try {
            UUID d = UUID.fromString(deviceIdRaw.trim());
            jdbc.update("UPDATE devices SET last_seen = NOW() WHERE user_id = ? AND device_uuid = ?", userId, d);
        } catch (IllegalArgumentException ignored) {
            // an unparsable device id only skips the last_seen bump
        }
    }

    /** Admin: per-user activity summary. */
    @Transactional(readOnly = true)
    public Map<String, Object> activity(UUID userId) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("userId", userId);
        List<DeviceView> devices = deviceService.listForUser(userId);
        out.put("lastSeen", devices.stream().map(DeviceView::lastSeen).filter(java.util.Objects::nonNull)
                .max(Instant::compareTo).orElse(null));
        out.put("lastEventAt", jdbc.query("SELECT max(received_at) FROM sync_events WHERE user_id = ?",
                rs -> rs.next() && rs.getTimestamp(1) != null ? rs.getTimestamp(1).toInstant() : null, userId));
        out.put("lastOccurredAt", jdbc.query("SELECT max(occurred_at) FROM sync_events WHERE user_id = ? AND status = 'accepted'",
                rs -> rs.next() && rs.getTimestamp(1) != null ? rs.getTimestamp(1).toInstant() : null, userId));
        Map<String, Object> byType = new LinkedHashMap<>();
        jdbc.query("SELECT event_type, count(*) FILTER (WHERE status = 'accepted'), count(*) FILTER (WHERE status = 'rejected') "
                        + "FROM sync_events WHERE user_id = ? GROUP BY event_type ORDER BY event_type",
                rs -> {
                    byType.put(rs.getString(1), Map.of("accepted", rs.getLong(2), "rejected", rs.getLong(3)));
                }, userId);
        out.put("eventsByType", byType);
        out.put("practiceAttempts", jdbc.queryForObject("SELECT count(*) FROM revision_attempts WHERE user_id = ?", Long.class, userId));
        out.put("mockTests", jdbc.queryForMap(
                "SELECT count(*) FILTER (WHERE status = 'completed') AS completed, count(*) FILTER (WHERE passed) AS passed, "
                        + "max(completed_at) AS \"lastCompletedAt\" FROM mock_tests WHERE user_id = ?", userId));
        out.put("readingSections", jdbc.queryForMap(
                "SELECT count(*) AS touched, count(*) FILTER (WHERE completed) AS completed FROM reading_progress WHERE user_id = ?", userId));
        out.put("premium", entitlementService.isPremium(userId));
        out.put("entitlement", entitlementService.activeEntitlement(userId).map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId());
            m.put("package", e.getLocalPriceCode());
            m.put("purchaseType", e.getPurchaseType());
            m.put("startsAt", e.getStartsAt());
            m.put("expiresAt", e.getExpiresAt());
            m.put("provider", e.getProvider());
            return m;
        }).orElse(null));
        out.put("freeMockTests", Map.of("allowed", entitlementService.freeMockTestsAllowed(),
                "used", entitlementService.freeMockTestsUsed(userId)));
        out.put("devices", devices);
        out.put("recentLeases", jdbc.queryForList("""
                SELECT l.id, d.device_uuid AS "deviceId", l.premium, l.package_code AS "packageCode", l.key_id AS "keyId",
                       l.issued_at AS "issuedAt", l.lease_until AS "leaseUntil", l.revoked_at AS "revokedAt"
                FROM entitlement_leases l JOIN devices d ON d.id = l.device_id
                WHERE l.user_id = ? ORDER BY l.issued_at DESC LIMIT 10""", userId));
        return out;
    }
}
