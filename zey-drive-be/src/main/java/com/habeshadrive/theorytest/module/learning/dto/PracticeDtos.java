package com.habeshadrive.theorytest.module.learning.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.QuestionView;
import com.habeshadrive.theorytest.module.content.dto.PublicContentDtos.LessonRef;
import lombok.Builder;

import java.time.Instant;
import java.util.List;

/** Online practice and flags (CONTRACT §7). */
public final class PracticeDtos {

    private PracticeDtos() {
    }

    /** POST /practice/answer body. timeMs optional. */
    public record AnswerRequest(Long questionId, Long selectedOptionId, Integer timeMs) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AnswerResult(boolean isCorrect, Long correctOptionId, String explanation, List<String> sectionNumbers,
                               List<LessonRef> sections) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TopicQuestions(Long topicId, String topicCode, boolean isFree, int total, List<QuestionView> questions) {
    }

    @Builder
    public record TopicProgress(Long topicId, long answered, long correct, long total) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FlagView(Long questionId, String questionCode, Long topicId, String text, String mediaUrl, Instant flaggedAt) {
    }
}
