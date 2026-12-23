package com.habeshadrive.theorytest.module.sync.service;

import com.habeshadrive.theorytest.module.assessment.service.GradingService;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.subscription.service.EntitlementService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Server-side re-grading of an offline mock test (CONTRACT §5 grading, §7 MOCK_TEST_COMPLETED):
 * score = number of answers whose option belongs to the question and has {@code options.is_correct};
 * unanswered or foreign options count as wrong; passed = score >= passMark.
 * <p>
 * Correctness and score come from the assessment module's {@link GradingService} (one implementation
 * for online and offline grading). This class only adds the "answered" count and drops selected options
 * that do not belong to the question, so {@code mock_test_items.selected_option_id} never points at a
 * foreign option.
 */
@Component
@RequiredArgsConstructor
public class SyncMockGrader {

    private final JdbcTemplate jdbc;
    private final GradingService gradingService;
    private final EntitlementService entitlementService;

    /**
     * The mock-test bank of a licence category, counted as the online draw counts it (MockTestService):
     * published live questions in its topics with at least two options and exactly one correct one.
     */
    private static final String BANK_SIZE_SQL = "SELECT count(*) FROM questions q WHERE " + QuestionRepository.LIVE
            + " AND q.category_id IN (" + QuestionRepository.AVAILABLE_TOPICS_SQL + ")"
            + " AND (SELECT count(*) FROM options o WHERE o.question_id = q.id AND o.deleted_at IS NULL) >= 2"
            + " AND (SELECT count(*) FROM options o WHERE o.question_id = q.id AND o.deleted_at IS NULL AND o.is_correct) = 1";

    public record Item(long questionId, Long selectedOptionId, boolean correct) { }

    public record Result(int score, int answered, List<Item> items) { }

    /** @param answers questionId → selected optionId (null = unanswered) */
    public Result grade(List<Long> questionIds, Map<Long, Long> answers) {
        if (questionIds.isEmpty()) return new Result(0, 0, List.of());
        String in = String.join(",", questionIds.stream().map(id -> "?").toList());
        // optionId → (questionId, isCorrect)
        Map<Long, long[]> options = new HashMap<>();
        jdbc.query("SELECT id, question_id, is_correct FROM options WHERE deleted_at IS NULL AND question_id IN (" + in + ")",
                rs -> {
                    options.put(rs.getLong(1), new long[]{rs.getLong(2), rs.getBoolean(3) ? 1 : 0});
                }, questionIds.toArray());
        GradingService.GradeResult graded = gradingService.grade(questionIds, answers);
        int answered = 0;
        List<Item> items = new ArrayList<>(questionIds.size());
        for (GradingService.GradedAnswer a : graded.answers()) {
            Long opt = a.selectedOptionId();
            long[] o = opt == null ? null : options.get(opt);
            boolean valid = o != null && o[0] == a.questionId();
            if (valid) answered++;
            items.add(new Item(a.questionId(), valid ? opt : null, valid && a.correct()));
        }
        int score = graded.score();
        return new Result(score, answered, items);
    }

    /** How many questions an online mock test for this licence category could draw from. */
    public int bankSize(long licenceCategoryId) {
        String sql = BANK_SIZE_SQL.replace(":licenceCategoryId", "?");
        int params = (BANK_SIZE_SQL.length() - sql.length()) / (":licenceCategoryId".length() - 1);
        Integer n = jdbc.queryForObject(sql, Integer.class, Collections.nCopies(params, licenceCategoryId).toArray());
        return n == null ? 0 : n;
    }

    /** Whether the user held Premium at {@code at} (an entitlement covering that moment, ended or not). */
    public boolean premiumAt(UUID userId, Instant at) {
        Integer n = jdbc.queryForObject("""
                SELECT count(*) FROM entitlements WHERE user_id = ? AND deleted_at IS NULL
                  AND status IN ('active', 'expired') AND starts_at <= ? AND (expires_at IS NULL OR expires_at >= ?)""",
                Integer.class, userId, Timestamp.from(at), Timestamp.from(at));
        return n != null && n > 0;
    }

    /** Whether a free learner has free mock tests left (the same count the lease and the online start use). */
    public boolean freeMockTestLeft(UUID userId) {
        return entitlementService.freeMockTestsUsed(userId) < entitlementService.freeMockTestsAllowed();
    }

    /** Ids among {@code questionIds} that do not exist (or are deleted). */
    public List<Long> unknownQuestions(List<Long> questionIds) {
        if (questionIds.isEmpty()) return List.of();
        String in = String.join(",", questionIds.stream().map(id -> "?").toList());
        Map<Long, Boolean> found = new LinkedHashMap<>();
        jdbc.query("SELECT id FROM questions WHERE deleted_at IS NULL AND id IN (" + in + ")",
                rs -> { found.put(rs.getLong(1), true); }, questionIds.toArray());
        return questionIds.stream().filter(id -> !found.containsKey(id)).toList();
    }
}
