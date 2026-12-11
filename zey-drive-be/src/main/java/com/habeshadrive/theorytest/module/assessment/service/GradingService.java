package com.habeshadrive.theorytest.module.assessment.service;

import com.habeshadrive.theorytest.module.content.domain.Option;
import com.habeshadrive.theorytest.module.content.repository.OptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Grades answers against the stored correct options (CONTRACT §5): score = number of correct answers; an unanswered
 * question, or an option that does not belong to the question, counts as wrong. Used by online mock tests and by
 * BE-3's sync to re-grade {@code MOCK_TEST_COMPLETED}.
 */
@Service
@RequiredArgsConstructor
public class GradingService {

    private final OptionRepository optionRepository;

    public record GradedAnswer(Long questionId, Long selectedOptionId, Long correctOptionId, boolean correct) {
    }

    public record GradeResult(int score, int total, List<GradedAnswer> answers, Set<Long> unknownQuestionIds) {
        public boolean passed(int passMark) {
            return score >= passMark;
        }
    }

    /**
     * @param questionIds the drawn questions, in order (total = its size)
     * @param answers     questionId → selected option id (missing or null = unanswered)
     */
    @Transactional(readOnly = true)
    public GradeResult grade(List<Long> questionIds, Map<Long, Long> answers) {
        Map<Long, Long> correct = correctOptions(questionIds);
        Map<Long, Set<Long>> valid = new HashMap<>();
        for (Option o : optionRepository.findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(questionIds)) {
            valid.computeIfAbsent(o.getQuestion().getId(), k -> new HashSet<>()).add(o.getId());
        }
        List<GradedAnswer> out = new ArrayList<>();
        Set<Long> unknown = new LinkedHashSet<>();
        int score = 0;
        for (Long qid : questionIds) {
            Long selected = answers == null ? null : answers.get(qid);
            Long right = correct.get(qid);
            if (right == null) {
                unknown.add(qid);
            }
            boolean ok = selected != null && right != null && selected.equals(right)
                    && valid.getOrDefault(qid, Set.of()).contains(selected);
            if (ok) {
                score++;
            }
            out.add(new GradedAnswer(qid, selected, right, ok));
        }
        return new GradeResult(score, questionIds.size(), out, unknown);
    }

    /** questionId → id of its correct option. */
    @Transactional(readOnly = true)
    public Map<Long, Long> correctOptions(Collection<Long> questionIds) {
        Map<Long, Long> out = new HashMap<>();
        if (questionIds.isEmpty()) {
            return out;
        }
        for (Option o : optionRepository.findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(questionIds)) {
            if (Boolean.TRUE.equals(o.getIsCorrect())) {
                out.put(o.getQuestion().getId(), o.getId());
            }
        }
        return out;
    }
}
