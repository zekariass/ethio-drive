package com.habeshadrive.theorytest.module.learning.service;

import com.habeshadrive.theorytest.common.entitlement.EntitlementChecker;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.exception.SubscriptionRequiredException;
import com.habeshadrive.theorytest.common.i18n.ContentText;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.QuestionView;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService;
import com.habeshadrive.theorytest.module.assessment.service.QuestionPresenter;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.CategoryRepository;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.content.service.ContentAccess;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers;
import com.habeshadrive.theorytest.module.learning.domain.QuestionFlag;
import com.habeshadrive.theorytest.module.learning.domain.RevisionAttempt;
import com.habeshadrive.theorytest.module.learning.domain.RevisionSession;
import com.habeshadrive.theorytest.module.learning.dto.PracticeDtos.*;
import com.habeshadrive.theorytest.module.learning.repository.QuestionFlagRepository;
import com.habeshadrive.theorytest.module.learning.repository.RevisionAttemptRepository;
import com.habeshadrive.theorytest.module.learning.repository.RevisionSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Online practice for the web (CONTRACT §7): questions per topic, answer checking with explanation, progress and flags.
 * Free topics (topic or parent is_free) are open to everyone signed in; other topics need premium.
 * Attempts are stored in revision_attempts inside one open practice session per user and topic.
 */
@Service
@RequiredArgsConstructor
public class PracticeService {

    private final QuestionRepository questionRepository;
    private final CategoryRepository categoryRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final LessonNumbers lessonNumbers;
    private final RevisionAttemptRepository attemptRepository;
    private final RevisionSessionRepository sessionRepository;
    private final QuestionFlagRepository flagRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final QuestionPresenter presenter;
    private final ContentText text;
    private final EntitlementChecker entitlementChecker;
    private final SecureRandom random = new SecureRandom();

    /** Published questions of a topic (a level-1 topic includes its children), options shuffled per question rules. */
    @Transactional(readOnly = true)
    public TopicQuestions topicQuestions(UUID userId, Long topicId, Long licenceCategoryId, boolean shuffle) {
        Long filter = licenceCategoryRepository.contentFilter(licenceCategoryId);
        Category topic = categoryRepository.findByIdAndDeletedAtIsNull(topicId)
                .filter(ContentAccess::topicLive)
                .orElseThrow(() -> new ResourceNotFoundException("Topic " + topicId + " not found"));
        if (!topic.isEffectivelyFree() && !entitlementChecker.isPremium(userId)) {
            throw new SubscriptionRequiredException("This topic is part of the premium question bank", "SUBSCRIPTION_REQUIRED");
        }
        Set<Long> ids = new LinkedHashSet<>();
        ids.add(topic.getId());
        if (topic.getParentCategory() == null) {
            categoryRepository.findByParentCategoryIdAndActiveTrueAndDeletedAtIsNull(topic.getId()).stream()
                    .filter(c -> ContentAccess.topicAvailable(c, filter))
                    .forEach(c -> ids.add(c.getId()));
        }
        List<Question> questions = new ArrayList<>(questionRepository.findPublishedByTopicIds(ids));
        Map<Long, List<Option>> options = presenter.options(questions.stream().map(Question::getId).toList());
        if (shuffle) {
            MockDrawService.shuffle(questions, random);
        }
        List<QuestionView> views = new ArrayList<>();
        for (Question q : questions) {
            List<Option> opts = options.getOrDefault(q.getId(), List.of());
            List<Long> order = opts.stream().map(Option::getId).collect(Collectors.toCollection(ArrayList::new));
            if (shuffle && Boolean.TRUE.equals(q.getShuffleOptions()) && !Question.TYPE_TRUE_FALSE.equals(q.getQuestionType())) {
                MockDrawService.shuffle(order, random);
            }
            views.add(presenter.question(q, opts, order, false));
        }
        return TopicQuestions.builder().topicId(topic.getId()).topicCode(topic.getCode())
                .isFree(topic.isEffectivelyFree()).total(views.size()).questions(views).build();
    }

    @Transactional
    public AnswerResult answer(UUID userId, AnswerRequest request) {
        if (request == null || request.questionId() == null || request.selectedOptionId() == null) {
            throw new BadRequestException("questionId and selectedOptionId are required");
        }
        Question q = questionRepository.findByIdAndDeletedAtIsNull(request.questionId())
                .filter(x -> Question.STATUS_PUBLISHED.equals(x.getStatus()) && Boolean.TRUE.equals(x.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Question " + request.questionId() + " not found"));
        if (!q.getCategory().isEffectivelyFree() && !entitlementChecker.isPremium(userId)) {
            throw new SubscriptionRequiredException("This question is part of the premium question bank", "SUBSCRIPTION_REQUIRED");
        }
        return recordAttempt(userId, q, request.selectedOptionId(),
                request.timeMs() == null ? null : request.timeMs(), Instant.now(), null, null);
    }

    /**
     * Grades and stores one practice attempt. Idempotent on {@code clientEventId} (sync PRACTICE_ATTEMPT, BE-3);
     * a repeated answer to the same question in the open session updates that attempt.
     */
    @Transactional
    public AnswerResult recordAttempt(UUID userId, Question q, Long selectedOptionId, Integer timeMs,
                                      Instant occurredAt, UUID clientEventId, Long deviceId) {
        List<Option> opts = presenter.options(List.of(q.getId())).getOrDefault(q.getId(), List.of());
        Option selected = opts.stream().filter(o -> o.getId().equals(selectedOptionId)).findFirst()
                .orElseThrow(() -> new BadRequestException("Option " + selectedOptionId + " does not belong to question " + q.getId()));
        Long correctId = opts.stream().filter(o -> Boolean.TRUE.equals(o.getIsCorrect())).map(Option::getId).findFirst().orElse(null);
        boolean correct = Boolean.TRUE.equals(selected.getIsCorrect());

        if (clientEventId == null || attemptRepository.findByClientEventId(clientEventId).isEmpty()) {
            RevisionSession session = sessionRepository.findFirstByUserIdAndCategoryIdOrderByCreatedAtDesc(userId, q.getCategory().getId())
                    .filter(s -> !Boolean.TRUE.equals(s.getIsComplete()))
                    .orElseGet(() -> sessionRepository.save(RevisionSession.builder().id(UUID.randomUUID()).userId(userId).category(q.getCategory())
                            .createdAt(Instant.now()).updatedAt(Instant.now()).build()));
            RevisionAttempt a = attemptRepository.findFirstByUserIdAndQuestionIdAndSessionId(userId, q.getId(), session.getId())
                    .orElseGet(() -> RevisionAttempt.builder().userId(userId).session(session).question(q).build());
            int points = correct ? 10 : 0;
            a.setSelectedOption(selected);
            a.setIsCorrect(correct);
            a.setTimeTakenSeconds(timeMs == null ? 0 : Math.max(0, timeMs / 1000));
            a.setBasePoints(points);
            a.setPointsAwarded(points);
            a.setOccurredAt(occurredAt);
            if (clientEventId != null) {
                a.setClientEventId(clientEventId);
            }
            if (deviceId != null) {
                a.setDeviceId(deviceId);
            }
            attemptRepository.save(a);
            session.setLastQuestionAttempted(q);
            sessionRepository.save(session);
        }
        Explanation e = presenter.explanations(List.of(q.getId())).get(q.getId());
        return AnswerResult.builder().isCorrect(correct).correctOptionId(correctId).explanation(presenter.explanation(e))
                .sectionNumbers(q.getSections().stream().map(BookSection::getNumber).sorted().toList())
                .sections(LessonNumbers.refs(q.getSections(), lessonNumbers.all())).build();
    }

    /** Per-topic progress: distinct questions answered, answered correctly, and published total. */
    @Transactional(readOnly = true)
    public List<TopicProgress> progress(UUID userId) {
        Map<Long, Long> totals = new HashMap<>();
        for (Object[] r : questionRepository.countPublishedByTopic()) {
            totals.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        Map<Long, long[]> done = new HashMap<>();
        for (Object[] r : attemptRepository.progressByTopic(userId)) {
            done.put(((Number) r[0]).longValue(), new long[]{((Number) r[1]).longValue(), ((Number) r[2]).longValue()});
        }
        Set<Long> topics = new TreeSet<>(totals.keySet());
        topics.addAll(done.keySet());
        return topics.stream().map(t -> TopicProgress.builder().topicId(t)
                .answered(done.getOrDefault(t, new long[2])[0]).correct(done.getOrDefault(t, new long[2])[1])
                .total(totals.getOrDefault(t, 0L)).build()).toList();
    }

    // ------------------------------------------------------------------ flags

    /**
     * Online flag/un-flag, same storage as sync FLAG_SET (BE-3): a question_flags row means flagged (with
     * updated_at/occurred_at for /sync/pull); an un-flag deletes the row and upserts a sync_tombstones FLAG row so
     * other devices drop it on their next pull.
     */
    @Transactional
    public void setFlag(UUID userId, Long questionId, boolean flagged) {
        if (questionRepository.findByIdAndDeletedAtIsNull(questionId).isEmpty()) {
            throw new ResourceNotFoundException("Question " + questionId + " not found");
        }
        java.sql.Timestamp now = java.sql.Timestamp.from(Instant.now());
        if (flagged) {
            jdbc.update("INSERT INTO question_flags (user_id, question_id, created_at, updated_at, occurred_at) "
                    + "VALUES (?, ?, NOW(), NOW(), ?) ON CONFLICT (user_id, question_id) DO UPDATE SET "
                    + "occurred_at = EXCLUDED.occurred_at, updated_at = NOW()", userId, questionId, now);
            jdbc.update("DELETE FROM sync_tombstones WHERE user_id = ? AND entity = 'FLAG' AND entity_id = ?", userId, questionId);
        } else {
            int removed = jdbc.update("DELETE FROM question_flags WHERE user_id = ? AND question_id = ?", userId, questionId);
            if (removed > 0) {
                jdbc.update("INSERT INTO sync_tombstones (user_id, entity, entity_id, occurred_at, deleted_at) "
                        + "VALUES (?, 'FLAG', ?, ?, NOW()) ON CONFLICT (user_id, entity, entity_id) DO UPDATE SET "
                        + "occurred_at = EXCLUDED.occurred_at, deleted_at = NOW()", userId, questionId, now);
            }
        }
    }

    @Transactional(readOnly = true)
    public Page<FlagView> flags(UUID userId, int page, int size) {
        Page<QuestionFlag> p = flagRepository.findByUserId(userId,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100), Sort.by(Sort.Direction.DESC, "createdAt")));
        Map<Long, Question> qs = questionRepository.findAllById(p.getContent().stream().map(QuestionFlag::getQuestionId).toList())
                .stream().collect(Collectors.toMap(Question::getId, x -> x));
        return p.map(f -> {
            Question q = qs.get(f.getQuestionId());
            return FlagView.builder().questionId(f.getQuestionId()).flaggedAt(f.getCreatedAt())
                    .questionCode(q == null ? null : q.getCode())
                    .topicId(q == null ? null : q.getCategory().getId())
                    .text(q == null ? null : text.question(q))
                    .mediaUrl(q == null || q.getMediaAsset() == null ? null
                            : presenter.question(q, List.of(), null, false).mediaUrl())
                    .build();
        });
    }
}
