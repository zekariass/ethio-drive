package com.habeshadrive.theorytest.module.sync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.NullNode;
import com.habeshadrive.theorytest.module.sync.dto.SyncPushRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Applies one pushed event in its own transaction (CONTRACT §7). Idempotent by
 * {@code sync_events.client_event_id}: an event already seen returns its stored outcome.
 * Payload rules:
 * <ul>
 *   <li>PRACTICE_ATTEMPT → revision_attempts (isCorrect is recomputed from options.is_correct);</li>
 *   <li>MOCK_TEST_COMPLETED → mock_tests + mock_test_items, re-graded on the server;</li>
 *   <li>READING_PROGRESS, FLAG_SET, BOOKMARK_SET → upsert, last write wins by occurredAt.</li>
 * </ul>
 * Plain JDBC on purpose: these tables belong to the content/learning modules, and SQL keeps this
 * module independent of their entity classes.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SyncEventApplier {

    public static final Set<String> TYPES = Set.of(
            "PRACTICE_ATTEMPT", "MOCK_TEST_COMPLETED", "READING_PROGRESS", "FLAG_SET", "BOOKMARK_SET");
    static final int MAX_MOCK_QUESTIONS = 300;
    /** Device clocks ahead of the server by more than this are clamped to server time. */
    static final Duration MAX_FUTURE_SKEW = Duration.ofMinutes(5);

    private final JdbcTemplate jdbc;
    private final SyncMockGrader grader;
    private final ObjectMapper objectMapper;

    /** null reason = accepted. */
    public record Outcome(String id, String reason) {
        public boolean accepted() {
            return reason == null;
        }
    }

    /** Rejected without touching the database (malformed envelope). */
    static final class Reject extends RuntimeException {
        final String reason;

        Reject(String reason) {
            super(reason, null, false, false);
            this.reason = reason;
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Outcome apply(UUID userId, Long deviceId, SyncPushRequest.Event e) {
        String rawId = e.getId();
        UUID id;
        try {
            id = UUID.fromString(rawId == null ? "" : rawId.trim());
        } catch (IllegalArgumentException ex) {
            return new Outcome(rawId, "INVALID_ID");
        }
        Outcome seen = storedOutcome(userId, id, rawId);
        if (seen != null) return seen;

        String type = e.getType() == null ? "" : e.getType().trim().toUpperCase();
        if (!TYPES.contains(type)) return new Outcome(rawId, "UNKNOWN_TYPE");
        Instant occurredAt;
        try {
            occurredAt = Instant.parse(e.getOccurredAt());
        } catch (DateTimeParseException | NullPointerException ex) {
            return new Outcome(rawId, "INVALID_OCCURRED_AT");
        }
        Instant now = Instant.now();
        if (occurredAt.isAfter(now.plus(MAX_FUTURE_SKEW))) occurredAt = now;
        JsonNode p = e.getPayload() == null ? NullNode.getInstance() : e.getPayload();

        Long rowId = jdbc.query("""
                INSERT INTO sync_events (client_event_id, user_id, device_id, event_type, payload, occurred_at, status)
                VALUES (?, ?, ?, ?, ?::jsonb, ?, 'accepted')
                ON CONFLICT (client_event_id) DO NOTHING RETURNING id""",
                rs -> rs.next() ? rs.getLong(1) : null,
                id, userId, deviceId, type, p.isObject() ? p.toString() : "{}", Timestamp.from(occurredAt));
        if (rowId == null) {
            Outcome concurrent = storedOutcome(userId, id, rawId);
            return concurrent != null ? concurrent : new Outcome(rawId, "DUPLICATE_ID");
        }

        String reason;
        try {
            if (!p.isObject()) throw new Reject("INVALID_PAYLOAD");
            reason = switch (type) {
                case "PRACTICE_ATTEMPT" -> practiceAttempt(userId, deviceId, id, occurredAt, p);
                case "MOCK_TEST_COMPLETED" -> mockTestCompleted(userId, deviceId, id, occurredAt, p);
                case "READING_PROGRESS" -> readingProgress(userId, occurredAt, p);
                case "FLAG_SET" -> flagSet(userId, occurredAt, p);
                case "BOOKMARK_SET" -> bookmarkSet(userId, occurredAt, p);
                default -> "UNKNOWN_TYPE";
            };
        } catch (Reject r) {
            reason = r.reason;
        }
        if (reason != null) {
            jdbc.update("UPDATE sync_events SET status = 'rejected', reject_reason = ? WHERE id = ?", reason, rowId);
        }
        return new Outcome(rawId, reason);
    }

    private Outcome storedOutcome(UUID userId, UUID id, String rawId) {
        return jdbc.query("SELECT user_id, status, reject_reason FROM sync_events WHERE client_event_id = ?",
                rs -> {
                    if (!rs.next()) return null;
                    if (!userId.equals(rs.getObject(1, UUID.class))) return new Outcome(rawId, "DUPLICATE_ID");
                    return "accepted".equals(rs.getString(2)) ? new Outcome(rawId, null)
                            : new Outcome(rawId, rs.getString(3) != null ? rs.getString(3) : "REJECTED");
                }, id);
    }

    // ------------------------------------------------------------------ PRACTICE_ATTEMPT

    private String practiceAttempt(UUID userId, Long deviceId, UUID eventId, Instant occurredAt, JsonNode p) {
        long questionId = requireLong(p, "questionId");
        long optionId = requireLong(p, "selectedOptionId");
        Long categoryId = jdbc.query("SELECT category_id FROM questions WHERE id = ? AND deleted_at IS NULL",
                rs -> rs.next() ? rs.getLong(1) : null, questionId);
        if (categoryId == null) return "UNKNOWN_QUESTION";
        Boolean correct = jdbc.query("SELECT is_correct FROM options WHERE id = ? AND question_id = ?",
                rs -> rs.next() ? rs.getBoolean(1) : null, optionId, questionId);
        if (correct == null) return "UNKNOWN_OPTION";
        long timeMs = Math.max(0, optLong(p, "timeMs", 0));

        UUID sessionId = practiceSession(userId, deviceId, p.path("sessionId").asText(null), occurredAt, categoryId);
        jdbc.update("""
                INSERT INTO revision_attempts (user_id, session_id, question_id, selected_option_id, is_correct,
                    time_taken_seconds, points_awarded, client_event_id, device_id, occurred_at, received_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NOW())
                ON CONFLICT DO NOTHING""",
                userId, sessionId, questionId, optionId, correct, (int) Math.min(Integer.MAX_VALUE, timeMs / 1000),
                eventId, deviceId, Timestamp.from(occurredAt));
        jdbc.update("UPDATE revision_sessions SET last_question_attempted_id = ?, updated_at = NOW() WHERE id = ?",
                questionId, sessionId);
        return null;
    }

    /**
     * revision_attempts needs a revision_sessions row. The client's sessionId is used when it is a UUID
     * not owned by someone else; otherwise a stable id is derived from (user, client session or day).
     */
    private UUID practiceSession(UUID userId, Long deviceId, String clientSession, Instant occurredAt, long categoryId) {
        UUID candidate = null;
        if (clientSession != null && !clientSession.isBlank()) {
            try {
                candidate = UUID.fromString(clientSession.trim());
            } catch (IllegalArgumentException ignored) {
                candidate = UUID.nameUUIDFromBytes(("practice:" + userId + ":" + clientSession.trim()).getBytes());
            }
        } else {
            LocalDate day = occurredAt.atZone(ZoneOffset.UTC).toLocalDate();
            candidate = UUID.nameUUIDFromBytes(("practice:" + userId + ":" + deviceId + ":" + day).getBytes());
        }
        UUID owner = ownerOf(candidate);
        if (owner != null && !owner.equals(userId)) {
            candidate = UUID.nameUUIDFromBytes(("practice:" + userId + ":" + candidate).getBytes());
            owner = ownerOf(candidate);
        }
        if (owner == null) {
            jdbc.update("""
                    INSERT INTO revision_sessions (id, user_id, category_id, created_at, updated_at)
                    VALUES (?, ?, ?, NOW(), NOW()) ON CONFLICT (id) DO NOTHING""", candidate, userId, categoryId);
        }
        return candidate;
    }

    private UUID ownerOf(UUID sessionId) {
        return jdbc.query("SELECT user_id FROM revision_sessions WHERE id = ?",
                rs -> rs.next() ? rs.getObject(1, UUID.class) : null, sessionId);
    }

    // ------------------------------------------------------------------ MOCK_TEST_COMPLETED

    private String mockTestCompleted(UUID userId, Long deviceId, UUID eventId, Instant occurredAt, JsonNode p) {
        JsonNode qs = p.path("questionIds");
        if (!qs.isArray() || qs.isEmpty() || qs.size() > MAX_MOCK_QUESTIONS) return "INVALID_PAYLOAD";
        List<Long> questionIds = new ArrayList<>();
        for (JsonNode q : qs) {
            if (!q.canConvertToLong()) return "INVALID_PAYLOAD";
            if (!questionIds.contains(q.asLong())) questionIds.add(q.asLong());
        }
        if (!grader.unknownQuestions(questionIds).isEmpty()) return "UNKNOWN_QUESTION";

        Map<Long, Long> answers = new LinkedHashMap<>();
        JsonNode ans = p.path("answers");
        if (!ans.isMissingNode() && !ans.isNull()) {
            if (!ans.isArray()) return "INVALID_PAYLOAD";
            for (JsonNode a : ans) {
                if (!a.path("questionId").canConvertToLong()) return "INVALID_PAYLOAD";
                JsonNode sel = a.path("selectedOptionId");
                answers.put(a.path("questionId").asLong(), sel.canConvertToLong() ? sel.asLong() : null);
            }
        }

        String clientSession = textOrNull(p, "sessionId");
        if (clientSession != null && clientSession.length() > 100) clientSession = clientSession.substring(0, 100);
        if (clientSession != null) {
            Integer dup = jdbc.queryForObject(
                    "SELECT count(*) FROM mock_tests WHERE user_id = ? AND client_session_id = ?",
                    Integer.class, userId, clientSession);
            if (dup != null && dup > 0) return null; // same session pushed under another event id: already stored
        }

        Long configId = p.path("configId").canConvertToLong() ? p.path("configId").asLong() : null;
        Long licenceCategoryId = p.path("licenceCategoryId").canConvertToLong() ? p.path("licenceCategoryId").asLong() : null;
        Map<String, Object> config = null;
        if (configId != null) {
            List<Map<String, Object>> rows = jdbc.queryForList(
                    "SELECT id, jurisdiction_id, licence_category_id, pass_mark, total_questions, duration_minutes " +
                    "FROM mock_test_configs WHERE id = ?", configId);
            if (rows.isEmpty()) return "UNKNOWN_CONFIG";
            config = rows.get(0);
            if (licenceCategoryId == null) licenceCategoryId = ((Number) config.get("licence_category_id")).longValue();
        }
        if (licenceCategoryId == null) return "INVALID_PAYLOAD";
        Long jurisdictionId = jdbc.query("SELECT jurisdiction_id FROM licence_categories WHERE id = ?",
                rs -> rs.next() ? rs.getLong(1) : null, licenceCategoryId);
        if (jurisdictionId == null) return "UNKNOWN_LICENCE_CATEGORY";
        if (config == null) {
            List<Map<String, Object>> rows = jdbc.queryForList(
                    "SELECT id, jurisdiction_id, licence_category_id, pass_mark, total_questions, duration_minutes " +
                    "FROM mock_test_configs WHERE licence_category_id = ? AND active ORDER BY id LIMIT 1", licenceCategoryId);
            if (!rows.isEmpty()) config = rows.get(0);
        }

        int total = questionIds.size();
        int passMark;
        int allocatedSec;
        if (config != null) {
            int cfgTotal = ((Number) config.get("total_questions")).intValue();
            // The app draws the configured number of questions, fewer only when the bank is smaller (as online).
            // A shorter test from a changed app would otherwise be stored, and could pass, with a single question.
            if (total < cfgTotal && total < Math.min(cfgTotal, grader.bankSize(licenceCategoryId))) {
                return "MOCK_TOO_SHORT";
            }
            int cfgPass = ((Number) config.get("pass_mark")).intValue();
            // A shorter test (small bank) keeps the same pass ratio.
            passMark = total == cfgTotal ? cfgPass : (int) Math.ceil((double) cfgPass * total / cfgTotal);
            allocatedSec = ((Number) config.get("duration_minutes")).intValue() * 60;
            configId = ((Number) config.get("id")).longValue();
        } else {
            passMark = (int) Math.ceil(total * 0.74);
            allocatedSec = 60 * 60;
        }
        passMark = Math.max(1, Math.min(passMark, total));

        // Offline mock tests count against the free allowance like online ones: a learner who was not Premium
        // when taking it needs a free mock test left (the app checks the same before starting one).
        if (!grader.premiumAt(userId, occurredAt) && !grader.freeMockTestLeft(userId)) {
            return "FREE_USAGE_EXCEEDED";
        }

        SyncMockGrader.Result g = grader.grade(questionIds, answers);
        boolean passed = g.score() >= passMark;
        long durationSec = Math.max(0, optLong(p, "durationSec", 0));
        Instant startedAt = parseInstant(textOrNull(p, "startedAt"));
        if (startedAt == null) startedAt = occurredAt.minusSeconds(durationSec);

        String questionIdsJson;
        try {
            questionIdsJson = objectMapper.writeValueAsString(questionIds);
        } catch (Exception ex) {
            return "INVALID_PAYLOAD";
        }
        Long mockId = jdbc.query("""
                INSERT INTO mock_tests (user_id, jurisdiction_id, licence_category_id, config_id, status, total_questions,
                    questions_answered, correct_answers, total_score, passing_score, passed, total_time_seconds,
                    allocated_time_seconds, question_ids, client_event_id, device_id, started_at, completed_at,
                    client_session_id, received_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())
                ON CONFLICT (client_event_id) DO NOTHING RETURNING id""",
                rs -> rs.next() ? rs.getLong(1) : null,
                userId, jurisdictionId, licenceCategoryId, configId, total, g.answered(), g.score(), g.score(),
                passMark, passed, (int) Math.min(Integer.MAX_VALUE, durationSec), allocatedSec, questionIdsJson,
                eventId, deviceId, Timestamp.from(startedAt), Timestamp.from(occurredAt), clientSession);
        if (mockId == null) return null;
        int order = 1;
        for (SyncMockGrader.Item item : g.items()) {
            jdbc.update("""
                    INSERT INTO mock_test_items (mock_test_id, question_id, question_order, selected_option_id, is_correct,
                        answered_at, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())""",
                    mockId, item.questionId(), order++, item.selectedOptionId(), item.correct(),
                    item.selectedOptionId() != null ? Timestamp.from(occurredAt) : null);
        }
        log.debug("Synced mock test {} for user {}: {}/{} (pass {})", mockId, userId, g.score(), total, passMark);
        return null;
    }

    // ------------------------------------------------------------------ READING_PROGRESS

    private String readingProgress(UUID userId, Instant occurredAt, JsonNode p) {
        long sectionId = requireLong(p, "sectionId");
        JsonNode pr = p.path("progress");
        if (!pr.isNumber()) return "INVALID_PAYLOAD";
        double progress = Math.max(0, Math.min(1, pr.asDouble()));
        boolean completed = p.path("completed").asBoolean(false);
        if (!exists("SELECT 1 FROM book_sections WHERE id = ?", sectionId)) return "UNKNOWN_SECTION";
        jdbc.update("""
                INSERT INTO reading_progress (user_id, book_section_id, progress, completed, updated_at, occurred_at)
                VALUES (?, ?, ?, ?, NOW(), ?)
                ON CONFLICT (user_id, book_section_id) DO UPDATE SET
                    progress = EXCLUDED.progress, completed = EXCLUDED.completed,
                    updated_at = NOW(), occurred_at = EXCLUDED.occurred_at
                WHERE COALESCE(reading_progress.occurred_at, reading_progress.updated_at) <= EXCLUDED.occurred_at""",
                userId, sectionId, progress, completed, Timestamp.from(occurredAt));
        return null;
    }

    // ------------------------------------------------------------------ FLAG_SET / BOOKMARK_SET

    private String flagSet(UUID userId, Instant occurredAt, JsonNode p) {
        long questionId = requireLong(p, "questionId");
        if (!p.path("flagged").isBoolean()) return "INVALID_PAYLOAD";
        if (!exists("SELECT 1 FROM questions WHERE id = ? AND deleted_at IS NULL", questionId)) return "UNKNOWN_QUESTION";
        setMembership(userId, occurredAt, p.path("flagged").asBoolean(), "FLAG", questionId,
                "question_flags", "question_id");
        return null;
    }

    private String bookmarkSet(UUID userId, Instant occurredAt, JsonNode p) {
        long sectionId = requireLong(p, "sectionId");
        if (!p.path("bookmarked").isBoolean()) return "INVALID_PAYLOAD";
        if (!exists("SELECT 1 FROM book_sections WHERE id = ?", sectionId)) return "UNKNOWN_SECTION";
        setMembership(userId, occurredAt, p.path("bookmarked").asBoolean(), "BOOKMARK", sectionId,
                "section_bookmarks", "book_section_id");
        return null;
    }

    /**
     * Last-write-wins set membership. A row means "on"; a sync_tombstones row records the latest "off".
     * The write applies only when its occurredAt is not older than the latest known write.
     */
    private void setMembership(UUID userId, Instant occurredAt, boolean on, String entity, long entityId,
                               String table, String column) {
        Timestamp t = Timestamp.from(occurredAt);
        Timestamp rowTime = jdbc.query("SELECT COALESCE(occurred_at, created_at) FROM " + table
                        + " WHERE user_id = ? AND " + column + " = ?",
                rs -> rs.next() ? rs.getTimestamp(1) : null, userId, entityId);
        Timestamp tombTime = jdbc.query("SELECT occurred_at FROM sync_tombstones WHERE user_id = ? AND entity = ? AND entity_id = ?",
                rs -> rs.next() ? rs.getTimestamp(1) : null, userId, entity, entityId);
        Timestamp latest = rowTime == null ? tombTime : (tombTime == null || rowTime.after(tombTime) ? rowTime : tombTime);
        if (latest != null && latest.after(t)) return; // a newer write already won

        if (on) {
            jdbc.update("INSERT INTO " + table + " (user_id, " + column + ", created_at, updated_at, occurred_at) "
                    + "VALUES (?, ?, NOW(), NOW(), ?) ON CONFLICT (user_id, " + column + ") DO UPDATE SET "
                    + "occurred_at = EXCLUDED.occurred_at, updated_at = NOW()", userId, entityId, t);
            jdbc.update("DELETE FROM sync_tombstones WHERE user_id = ? AND entity = ? AND entity_id = ?",
                    userId, entity, entityId);
        } else {
            jdbc.update("DELETE FROM " + table + " WHERE user_id = ? AND " + column + " = ?", userId, entityId);
            jdbc.update("""
                    INSERT INTO sync_tombstones (user_id, entity, entity_id, occurred_at, deleted_at)
                    VALUES (?, ?, ?, ?, NOW())
                    ON CONFLICT (user_id, entity, entity_id) DO UPDATE SET occurred_at = EXCLUDED.occurred_at, deleted_at = NOW()""",
                    userId, entity, entityId, t);
        }
    }

    // ------------------------------------------------------------------ helpers

    private boolean exists(String sql, Object... args) {
        return Boolean.TRUE.equals(jdbc.query(sql, (org.springframework.jdbc.core.ResultSetExtractor<Boolean>) rs -> rs.next(), args));
    }

    private static long requireLong(JsonNode p, String field) {
        JsonNode n = p.path(field);
        if (!n.canConvertToLong()) throw new Reject("INVALID_PAYLOAD");
        return n.asLong();
    }

    private static long optLong(JsonNode p, String field, long fallback) {
        JsonNode n = p.path(field);
        return n.isNumber() ? n.asLong() : fallback;
    }

    private static String textOrNull(JsonNode p, String field) {
        JsonNode n = p.path(field);
        return n.isMissingNode() || n.isNull() || n.asText().isBlank() ? null : n.asText().trim();
    }

    private static Instant parseInstant(String s) {
        if (s == null) return null;
        try {
            return Instant.parse(s);
        } catch (DateTimeParseException e) {
            return null;
        }
    }
}
