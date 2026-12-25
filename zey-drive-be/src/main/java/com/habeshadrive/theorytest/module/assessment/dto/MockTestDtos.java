package com.habeshadrive.theorytest.module.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habeshadrive.theorytest.module.content.dto.PublicContentDtos.LessonRef;
import lombok.Builder;

import java.time.Instant;
import java.util.List;

/** Online mock test API (CONTRACT §5, §7). */
public final class MockTestDtos {

    private MockTestDtos() {
    }

    /** POST /mock-tests/start body. licenceCategoryId null = the default licence category. */
    public record StartRequest(Long licenceCategoryId) {
    }

    public record Answer(Long questionId, Long selectedOptionId) {
    }

    /** POST /mock-tests/{id}/submit body. durationSec optional (server time is used when absent). */
    public record SubmitRequest(List<Answer> answers, Integer durationSec) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OptionView(Long id, String text, String mediaKey, String mediaUrl, Boolean isCorrect, Boolean fallback) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record QuestionView(Long id, String code, Long topicId, String type, String text, String mediaKey,
                               String mediaUrl, List<OptionView> options, Boolean fallback) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SessionView(Long sessionId, Long licenceCategoryId, Long configId, String status, int totalQuestions,
                              int durationMinutes, int passMark, Instant startedAt, Instant expiresAt,
                              Boolean freeMockTest, List<QuestionView> questions) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ResultItem(int order, Long questionId, String text, String mediaKey, String mediaUrl, String type,
                             Long topicId, List<OptionView> options, Long selectedOptionId, Long correctOptionId,
                             boolean isCorrect, String explanation, List<String> sectionNumbers,
                             List<LessonRef> sections) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ResultView(Long sessionId, Long licenceCategoryId, String status, int score, int totalQuestions,
                             int passMark, boolean passed, Integer durationSec, Instant startedAt, Instant completedAt,
                             List<ResultItem> items) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SummaryView(Long sessionId, Long licenceCategoryId, String status, Integer score, int totalQuestions,
                              int passMark, boolean passed, Integer durationSec, Instant startedAt, Instant completedAt,
                              Instant expiresAt) {
    }

    /** GET /mock-tests/eligibility */
    public record Eligibility(boolean premium, int freeMockTestsRemaining, boolean canStart) {
    }
}
