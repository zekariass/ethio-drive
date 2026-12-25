package com.habeshadrive.theorytest.module.assessment.service;

import com.habeshadrive.theorytest.common.entitlement.EntitlementChecker;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.exception.SubscriptionRequiredException;
import com.habeshadrive.theorytest.module.assessment.domain.MockTest;
import com.habeshadrive.theorytest.module.assessment.domain.MockTestItem;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.*;
import com.habeshadrive.theorytest.module.assessment.repository.MockTestItemRepository;
import com.habeshadrive.theorytest.module.assessment.repository.MockTestRepository;
import com.habeshadrive.theorytest.module.assessment.service.GradingService.GradeResult;
import com.habeshadrive.theorytest.module.assessment.service.GradingService.GradedAnswer;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.BankQuestion;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.DrawResult;
import com.habeshadrive.theorytest.module.assessment.service.MockDrawService.TopicInfo;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentAccess;
import com.habeshadrive.theorytest.module.content.service.ContentSettingsService;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers;
import com.habeshadrive.theorytest.module.content.service.MockTestConfigService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Online mock tests (CONTRACT §5, §7): start (gated by premium or the free mock count), submit (graded on the server),
 * results and history. Also records offline-completed mock tests for BE-3's sync ({@link #recordCompleted}).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MockTestService {

    public static final String IN_PROGRESS = "in_progress";
    public static final String COMPLETED = "completed";

    private final MockTestRepository mockTestRepository;
    private final MockTestItemRepository itemRepository;
    private final MockTestConfigRepository configRepository;
    private final MockTestConfigService configService;
    private final LessonNumbers lessonNumbers;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final QuestionRepository questionRepository;
    private final CategoryRepository categoryRepository;
    private final MockDrawService drawService;
    private final GradingService gradingService;
    private final QuestionPresenter presenter;
    private final ContentSettingsService settings;
    private final EntitlementChecker entitlementChecker;
    private final SecureRandom random = new SecureRandom();

    @Transactional(readOnly = true)
    public Eligibility eligibility(UUID userId) {
        boolean premium = entitlementChecker.isPremium(userId);
        int remaining = entitlementChecker.freeMockTestsRemaining(userId);
        return new Eligibility(premium, remaining, premium || remaining > 0);
    }

    @Transactional
    public SessionView start(UUID userId, Long licenceCategoryId) {
        LicenceCategory lc = licenceCategory(licenceCategoryId);
        MockTestConfig config = config(lc);
        boolean premium = entitlementChecker.isPremium(userId);
        boolean free = false;
        if (!premium) {
            if (entitlementChecker.freeMockTestsRemaining(userId) <= 0) {
                throw new SubscriptionRequiredException("The free mock test has been used. Subscribe to take more mock tests.",
                        "FREE_USAGE_EXCEEDED");
            }
            free = true;
        }

        List<Question> bank = questionRepository.findPublishedForLicenceCategory(lc.getId());
        Map<Long, List<Option>> options = presenter.options(bank.stream().map(Question::getId).toList());
        List<BankQuestion> bankQuestions = new ArrayList<>();
        for (Question q : bank) {
            List<Option> opts = options.getOrDefault(q.getId(), List.of());
            if (opts.size() < 2 || opts.stream().filter(o -> Boolean.TRUE.equals(o.getIsCorrect())).count() != 1) {
                continue;
            }
            bankQuestions.add(new BankQuestion(q.getId(), ContentAccess.level1(q.getCategory()).getId(), q.getQuestionType(),
                    Boolean.TRUE.equals(q.getShuffleOptions()), opts.stream().map(Option::getId).toList()));
        }
        if (bankQuestions.isEmpty()) {
            throw new BadRequestException("There are no published questions for " + lc.getCode() + " yet");
        }
        List<TopicInfo> topics = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(c -> c.getParentCategory() == null)
                .map(c -> new TopicInfo(c.getId(), c.getSortOrder())).toList();
        DrawResult draw = drawService.draw(config.getTotalQuestions(), weights(config), bankQuestions, topics,
                recentQuestionIds(userId, config.getAvoidRecentSessions()), random);

        Instant now = Instant.now();
        int total = draw.questionIds().size();
        Map<String, List<Long>> optionOrder = new LinkedHashMap<>();
        draw.optionOrder().forEach((k, v) -> optionOrder.put(String.valueOf(k), v));
        MockTest test = MockTest.builder()
                .userId(userId).jurisdiction(settings.defaultJurisdiction()).licenceCategory(lc).config(config)
                .status(IN_PROGRESS).totalQuestions(total).questionsAnswered(0).correctAnswers(0)
                .passingScore(MockDrawService.scaledPassMark(config.getPassMark(), config.getTotalQuestions(), total)).passed(false)
                .allocatedTimeSeconds(config.getDurationMinutes() * 60)
                .questionIds(new ArrayList<>(draw.questionIds())).optionOrder(optionOrder)
                .startedAt(now).expiresAt(now.plus(Duration.ofMinutes(config.getDurationMinutes())))
                .build();
        test = mockTestRepository.save(test);
        if (free) {
            entitlementChecker.recordFreeMockTestUse(userId);
        }
        log.info("Mock test {} started by {} ({} questions, quotas {})", test.getId(), userId, total, draw.quotas());
        return session(test, true, free);
    }

    /** The session (questions without answers) for resuming an in-progress test. */
    @Transactional(readOnly = true)
    public SessionView session(UUID userId, Long sessionId) {
        MockTest t = owned(userId, sessionId);
        return session(t, IN_PROGRESS.equals(t.getStatus()), null);
    }

    private SessionView session(MockTest t, boolean withQuestions, Boolean free) {
        List<QuestionView> questions = null;
        if (withQuestions) {
            List<Long> ids = t.getQuestionIds() == null ? List.of() : t.getQuestionIds();
            Map<Long, Question> byId = questionRepository.findAllById(ids).stream()
                    .collect(Collectors.toMap(Question::getId, q -> q));
            Map<Long, List<Option>> options = presenter.options(ids);
            questions = new ArrayList<>();
            for (Long id : ids) {
                Question q = byId.get(id);
                if (q != null) {
                    List<Long> order = t.getOptionOrder() == null ? null : t.getOptionOrder().get(String.valueOf(id));
                    questions.add(presenter.question(q, options.get(id), order, false));
                }
            }
        }
        MockTestConfig c = t.getConfig();
        return SessionView.builder().sessionId(t.getId()).licenceCategoryId(t.getLicenceCategory().getId())
                .configId(c == null ? null : c.getId()).status(t.getStatus()).totalQuestions(t.getTotalQuestions())
                .durationMinutes(t.getAllocatedTimeSeconds() / 60).passMark(t.getPassingScore())
                .startedAt(t.getStartedAt()).expiresAt(t.getExpiresAt()).freeMockTest(free).questions(questions).build();
    }

    @Transactional
    public ResultView submit(UUID userId, Long sessionId, SubmitRequest request) {
        MockTest t = owned(userId, sessionId);
        if (COMPLETED.equals(t.getStatus())) {
            return results(t); // idempotent re-submit
        }
        if (!IN_PROGRESS.equals(t.getStatus())) {
            throw new BadRequestException("Mock test " + sessionId + " is " + t.getStatus());
        }
        Map<Long, Long> answers = new HashMap<>();
        if (request != null && request.answers() != null) {
            for (Answer a : request.answers()) {
                if (a != null && a.questionId() != null && a.selectedOptionId() != null) {
                    answers.put(a.questionId(), a.selectedOptionId());
                }
            }
        }
        Instant now = Instant.now();
        Integer duration = request != null && request.durationSec() != null ? request.durationSec()
                : (int) Math.min(Duration.between(t.getStartedAt(), now).getSeconds(), Integer.MAX_VALUE);
        complete(t, answers, now, Math.max(0, duration));
        return results(t);
    }

    private void complete(MockTest t, Map<Long, Long> answers, Instant completedAt, int durationSec) {
        List<Long> ids = t.getQuestionIds() == null ? List.of() : t.getQuestionIds();
        GradeResult g = gradingService.grade(ids, answers);
        Map<Long, Question> byId = questionRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Question::getId, q -> q));
        Map<Long, Option> optionsById = new HashMap<>();
        presenter.options(ids).values().forEach(l -> l.forEach(o -> optionsById.put(o.getId(), o)));
        itemRepository.deleteByMockTestId(t.getId());
        itemRepository.flush();
        int order = 1;
        int answered = 0;
        for (GradedAnswer a : g.answers()) {
            Question q = byId.get(a.questionId());
            if (q == null) {
                continue;
            }
            Option selected = a.selectedOptionId() == null ? null : optionsById.get(a.selectedOptionId());
            if (selected != null) {
                answered++;
            }
            itemRepository.save(MockTestItem.builder().mockTest(t).question(q).questionOrder(order++)
                    .selectedOption(selected).isCorrect(a.correct()).answeredAt(selected == null ? null : completedAt).build());
        }
        t.setStatus(COMPLETED);
        t.setQuestionsAnswered(answered);
        t.setCorrectAnswers(g.score());
        t.setTotalScore(g.score());
        t.setPassed(g.score() >= t.getPassingScore());
        t.setCompletedAt(completedAt);
        t.setTotalTimeSeconds(durationSec);
        mockTestRepository.save(t);
    }

    /**
     * Records a mock test completed offline (sync {@code MOCK_TEST_COMPLETED}); grades it again on the server.
     * Idempotent on {@code clientEventId}: a repeat returns the stored test.
     */
    @Transactional
    public MockTest recordCompleted(UUID userId, UUID clientEventId, Long deviceId, Long licenceCategoryId, Long configId,
                                    Instant startedAt, Integer durationSec, List<Long> questionIds, Map<Long, Long> answers) {
        if (clientEventId != null) {
            Optional<MockTest> seen = mockTestRepository.findByClientEventId(clientEventId);
            if (seen.isPresent()) {
                return seen.get();
            }
        }
        LicenceCategory lc = licenceCategory(licenceCategoryId);
        MockTestConfig config = configId == null ? null : configRepository.findById(configId).orElse(null);
        if (config == null) {
            config = configRepository.findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(
                    settings.defaultJurisdiction().getId(), lc.getId()).orElse(null);
        }
        List<Long> ids = questionIds == null ? List.of() : questionIds;
        int passMark = config == null ? (int) Math.ceil(ids.size() * 0.74)
                : MockDrawService.scaledPassMark(config.getPassMark(), config.getTotalQuestions(), ids.size());
        Instant start = startedAt == null ? Instant.now() : startedAt;
        int duration = durationSec == null ? 0 : Math.max(0, durationSec);
        MockTest t = MockTest.builder()
                .userId(userId).jurisdiction(settings.defaultJurisdiction()).licenceCategory(lc).config(config)
                .status(IN_PROGRESS).totalQuestions(ids.size()).questionsAnswered(0).correctAnswers(0)
                .passingScore(passMark).passed(false)
                .allocatedTimeSeconds(config == null ? Math.max(60, duration) : config.getDurationMinutes() * 60)
                .questionIds(new ArrayList<>(ids)).clientEventId(clientEventId).deviceId(deviceId)
                .startedAt(start).expiresAt(start.plusSeconds(Math.max(60, duration)))
                .build();
        t = mockTestRepository.save(t);
        complete(t, answers == null ? Map.of() : answers, start.plusSeconds(duration), duration);
        return t;
    }

    @Transactional(readOnly = true)
    public ResultView results(UUID userId, Long sessionId) {
        MockTest t = owned(userId, sessionId);
        if (!COMPLETED.equals(t.getStatus())) {
            throw new BadRequestException("Mock test " + sessionId + " has not been submitted yet");
        }
        return results(t);
    }

    private ResultView results(MockTest t) {
        List<MockTestItem> items = itemRepository.findByMockTestIdOrderByQuestionOrder(t.getId());
        List<Long> qids = items.stream().map(i -> i.getQuestion().getId()).toList();
        Map<Long, List<Option>> options = presenter.options(qids);
        Map<Long, Explanation> explanations = presenter.explanations(qids);
        Map<Long, Long> correct = gradingService.correctOptions(qids);
        Map<Long, LessonNumbers.Lesson> lessons = lessonNumbers.all();
        List<ResultItem> out = new ArrayList<>();
        for (MockTestItem i : items) {
            Question q = i.getQuestion();
            List<Long> order = t.getOptionOrder() == null ? null : t.getOptionOrder().get(String.valueOf(q.getId()));
            QuestionView qv = presenter.question(q, options.get(q.getId()), order, true);
            out.add(ResultItem.builder().order(i.getQuestionOrder()).questionId(q.getId()).text(qv.text())
                    .mediaKey(qv.mediaKey()).mediaUrl(qv.mediaUrl()).type(qv.type()).topicId(qv.topicId())
                    .options(qv.options()).selectedOptionId(i.getSelectedOption() == null ? null : i.getSelectedOption().getId())
                    .correctOptionId(correct.get(q.getId())).isCorrect(Boolean.TRUE.equals(i.getIsCorrect()))
                    .explanation(presenter.explanation(explanations.get(q.getId())))
                    .sectionNumbers(q.getSections().stream().map(BookSection::getNumber).sorted().toList())
                    .sections(LessonNumbers.refs(q.getSections(), lessons))
                    .build());
        }
        return ResultView.builder().sessionId(t.getId()).licenceCategoryId(t.getLicenceCategory().getId())
                .status(t.getStatus()).score(nz(t.getCorrectAnswers())).totalQuestions(t.getTotalQuestions())
                .passMark(t.getPassingScore()).passed(Boolean.TRUE.equals(t.getPassed()))
                .durationSec(t.getTotalTimeSeconds()).startedAt(t.getStartedAt()).completedAt(t.getCompletedAt())
                .items(out).build();
    }

    @Transactional(readOnly = true)
    public Page<SummaryView> history(UUID userId, String status, int page, int size) {
        PageRequest pr = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<MockTest> p = status == null || status.isBlank() ? mockTestRepository.findByUserId(userId, pr)
                : mockTestRepository.findByUserIdAndStatus(userId, status, pr);
        return p.map(this::summary);
    }

    @Transactional(readOnly = true)
    public SummaryView summary(UUID userId, Long sessionId) {
        return summary(owned(userId, sessionId));
    }

    public SummaryView summary(MockTest t) {
        return SummaryView.builder().sessionId(t.getId()).licenceCategoryId(t.getLicenceCategory().getId())
                .status(t.getStatus()).score(COMPLETED.equals(t.getStatus()) ? nz(t.getCorrectAnswers()) : null)
                .totalQuestions(t.getTotalQuestions()).passMark(t.getPassingScore())
                .passed(Boolean.TRUE.equals(t.getPassed())).durationSec(t.getTotalTimeSeconds())
                .startedAt(t.getStartedAt()).completedAt(t.getCompletedAt()).expiresAt(t.getExpiresAt()).build();
    }

    @Transactional
    public void abandon(UUID userId, Long sessionId) {
        MockTest t = owned(userId, sessionId);
        if (IN_PROGRESS.equals(t.getStatus())) {
            t.setStatus("abandoned");
            t.setAbandonedAt(Instant.now());
            mockTestRepository.save(t);
        }
    }

    // ------------------------------------------------------------------ helpers

    private MockTest owned(UUID userId, Long id) {
        return mockTestRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test " + id + " not found"));
    }

    /** The licence category's active config, else the fallback of {@link MockTestConfigService#resolve} (CONTRACT §5). */
    private MockTestConfig config(LicenceCategory lc) {
        Long jurisdictionId = settings.defaultJurisdiction().getId();
        return configService.resolve(jurisdictionId, lc.getId())
                .orElseThrow(() -> new ResourceNotFoundException("No active mock test configuration for " + lc.getCode()));
    }

    private LicenceCategory licenceCategory(Long id) {
        if (id != null) {
            return licenceCategoryRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Licence category " + id + " not found"));
        }
        return licenceCategoryRepository.findByJurisdictionIdAndIsDefaultTrue(settings.defaultJurisdiction().getId())
                .orElseThrow(() -> new BadRequestException("licenceCategoryId is required"));
    }

    private Set<Long> recentQuestionIds(UUID userId, Integer sessions) {
        if (sessions == null || sessions <= 0) {
            return Set.of();
        }
        Set<Long> out = new HashSet<>();
        for (MockTest t : mockTestRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, sessions))) {
            if (t.getQuestionIds() != null) {
                out.addAll(t.getQuestionIds());
            }
        }
        return out;
    }

    private static Map<Long, Integer> weights(MockTestConfig c) {
        Map<Long, Integer> out = new HashMap<>();
        if (c.getTopicWeights() != null) {
            c.getTopicWeights().forEach((k, v) -> {
                try {
                    out.put(Long.parseLong(k), v);
                } catch (NumberFormatException ignored) {
                    // non-numeric keys are ignored
                }
            });
        }
        return out;
    }

    private static int nz(Integer i) {
        return i == null ? 0 : i;
    }
}
