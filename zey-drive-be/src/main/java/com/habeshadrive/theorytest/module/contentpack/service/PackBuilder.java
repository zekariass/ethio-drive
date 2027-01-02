package com.habeshadrive.theorytest.module.contentpack.service;

import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import com.habeshadrive.theorytest.common.i18n.Localized;
import com.habeshadrive.theorytest.common.i18n.TextResolver;
import com.habeshadrive.theorytest.common.i18n.Translatable;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentAccess;
import com.habeshadrive.theorytest.module.content.service.ContentSettingsService;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers;
import com.habeshadrive.theorytest.module.content.service.MarkdownDialect;
import com.habeshadrive.theorytest.module.content.service.PublicContentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Builds the offline content pack JSON of CONTRACT §4 for one language. Every text is resolved to the pack language
 * with the Amharic fallback; sections carry full bodies and resolved {@code isFree}. Only live content is included:
 * active topics/books/sections/signs and published, active questions.
 */
@Service
@RequiredArgsConstructor
public class PackBuilder {

    public static final int FORMAT_VERSION = 1;

    private final LicenceCategoryRepository licenceCategoryRepository;
    private final CategoryRepository categoryRepository;
    private final BookRepository bookRepository;
    private final BookSectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final OptionRepository optionRepository;
    private final ExplanationRepository explanationRepository;
    private final TrafficSignCategoryRepository signCategoryRepository;
    private final TrafficSignRepository signRepository;
    private final MockTestConfigRepository mockTestConfigRepository;
    private final ContentSettingsService settings;

    /** The pack plus the media keys it references. */
    public record Built(Map<String, Object> pack, Set<String> mediaKeys) {
    }

    @Transactional(readOnly = true)
    public Built build(String lang, int version) {
        Set<String> media = new TreeSet<>();
        Map<String, Object> pack = new LinkedHashMap<>();
        pack.put("formatVersion", FORMAT_VERSION);
        pack.put("version", version);
        pack.put("lang", lang);
        pack.put("generatedAt", Instant.now().toString());
        pack.put("settings", ordered("maxOptions", settings.maxOptions(), "freeMockTests", settings.freeMockTests()));

        Long jid = settings.defaultJurisdiction().getId();
        List<Map<String, Object>> lcs = new ArrayList<>();
        for (LicenceCategory lc : licenceCategoryRepository.findByJurisdictionIdAndActiveTrueOrderBySortOrderAsc(jid)) {
            Localized<LicenceCategoryTranslation> t = pick(lc, lang);
            lcs.add(ordered("id", lc.getId(), "code", lc.getCode(), "name", nn(t.get(LicenceCategoryTranslation::getName)),
                    "description", nn(t.get(LicenceCategoryTranslation::getDescription)), "sort", lc.getSortOrder(),
                    "isDefault", Boolean.TRUE.equals(lc.getIsDefault())));
        }
        pack.put("licenceCategories", lcs);

        List<Category> topics = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(ContentAccess::topicLive).toList();
        Set<Long> topicIds = topics.stream().map(Category::getId).collect(Collectors.toSet());
        List<Map<String, Object>> topicRows = new ArrayList<>();
        for (Category c : topics) {
            Localized<CategoryTranslation> t = pick(c, lang);
            topicRows.add(ordered("id", c.getId(), "code", c.getCode(),
                    "parentId", c.getParentCategory() == null ? null : c.getParentCategory().getId(),
                    "name", nn(t.get(CategoryTranslation::getName)), "description", nn(t.get(CategoryTranslation::getDescription)),
                    "icon", c.getIcon(), "sort", c.getSortOrder(), "isFree", c.isEffectivelyFree(),
                    "licenceCategoryIds", lcIds(c.getLicenceCategories())));
        }
        pack.put("topics", topicRows);

        List<Book> books = bookRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .filter(b -> Boolean.TRUE.equals(b.getActive())).toList();
        List<Map<String, Object>> bookRows = new ArrayList<>();
        for (Book b : books) {
            Localized<BookTranslation> t = pick(b, lang);
            bookRows.add(ordered("id", b.getId(), "code", b.getCode(), "number", b.getNumber(),
                    "title", nn(t.get(BookTranslation::getTitle)), "sort", b.getSortOrder(),
                    "isFree", Boolean.TRUE.equals(b.getIsFree()), "licenceCategoryIds", lcIds(b.getLicenceCategories())));
        }
        pack.put("books", bookRows);

        List<BookSection> sections = sectionRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .filter(ContentAccess::sectionLive)
                .sorted(Comparator.comparing((BookSection s) -> PublicContentService.numberKey(s.getNumber())))
                .toList();
        Set<Long> sectionIds = sections.stream().map(BookSection::getId).collect(Collectors.toSet());
        List<Map<String, Object>> sectionRows = new ArrayList<>();
        for (BookSection s : sections) {
            Localized<BookSectionTranslation> t = pick(s, lang);
            String body = nn(t.get(BookSectionTranslation::getBodyMd));
            media.addAll(MarkdownDialect.mediaKeys(body));
            sectionRows.add(ordered("id", s.getId(), "bookId", s.getBook().getId(),
                    "parentId", s.getParent() == null ? null : s.getParent().getId(), "number", s.getNumber(),
                    "title", nn(t.get(BookSectionTranslation::getTitle)), "bodyMd", body, "sort", s.getSortOrder(),
                    "isFree", s.isEffectivelyFree(), "licenceCategoryIds", lcIds(s.getLicenceCategories())));
        }
        pack.put("sections", sectionRows);

        List<Question> questions = questionRepository.findAllPublished().stream()
                .filter(q -> topicIds.contains(q.getCategory().getId())).toList();
        List<Long> qids = questions.stream().map(Question::getId).toList();
        Map<Long, List<Option>> options = qids.isEmpty() ? Map.of()
                : optionRepository.findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(qids).stream()
                .collect(Collectors.groupingBy(o -> o.getQuestion().getId(), LinkedHashMap::new, Collectors.toList()));
        Map<Long, Explanation> explanations = qids.isEmpty() ? Map.of()
                : explanationRepository.findByQuestionIdInAndDeletedAtIsNull(qids).stream()
                .collect(Collectors.toMap(e -> e.getQuestion().getId(), Function.identity(), (a, b) -> a));
        List<Map<String, Object>> questionRows = new ArrayList<>();
        List<Map<String, Object>> optionRows = new ArrayList<>();
        for (Question q : questions) {
            Localized<QuestionTranslation> t = pick(q, lang);
            Explanation e = explanations.get(q.getId());
            String explanation = e == null ? null
                    : LessonNumbers.withoutSourceNote(pick(e, lang).get(ExplanationTranslation::getBody));
            media.addAll(MarkdownDialect.mediaKeys(explanation));
            String qMedia = key(q.getMediaAsset());
            if (qMedia != null) {
                media.add(qMedia);
            }
            questionRows.add(ordered("id", q.getId(), "code", q.getCode(), "topicId", q.getCategory().getId(),
                    "type", q.getQuestionType(), "difficulty", q.getDifficulty(),
                    "shuffleOptions", Boolean.TRUE.equals(q.getShuffleOptions()), "mediaKey", qMedia,
                    "text", nn(t.get(QuestionTranslation::getQuestionText)), "explanation", nn(explanation),
                    "sectionIds", q.getSections().stream().map(BookSection::getId).filter(sectionIds::contains).sorted().toList(),
                    "isFree", q.getCategory().isEffectivelyFree()));
            for (Option o : options.getOrDefault(q.getId(), List.of())) {
                String oMedia = key(o.getMediaAsset());
                if (oMedia != null) {
                    media.add(oMedia);
                }
                optionRows.add(ordered("id", o.getId(), "questionId", q.getId(), "position", o.getPosition(),
                        "text", nn(o.shownText(pick(o, lang).get(OptionTranslation::getText))),
                        "isCorrect", Boolean.TRUE.equals(o.getIsCorrect()), "mediaKey", oMedia));
            }
        }
        pack.put("questions", questionRows);
        pack.put("options", optionRows);

        List<TrafficSignCategory> signCats = signCategoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive())).toList();
        Set<Long> signCatIds = signCats.stream().map(TrafficSignCategory::getId).collect(Collectors.toSet());
        List<Map<String, Object>> signCatRows = new ArrayList<>();
        for (TrafficSignCategory c : signCats) {
            Localized<TrafficSignCategoryTranslation> t = pick(c, lang);
            String k = key(c.getMediaAsset());
            if (k != null) {
                media.add(k);
            }
            signCatRows.add(ordered("id", c.getId(), "code", c.getCode(), "name", nn(t.get(TrafficSignCategoryTranslation::getName)),
                    "description", nn(t.get(TrafficSignCategoryTranslation::getDescription)), "sort", c.getSortOrder(), "mediaKey", k));
        }
        pack.put("trafficSignCategories", signCatRows);
        List<Map<String, Object>> signRows = new ArrayList<>();
        for (TrafficSign s : signRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc()) {
            if (!Boolean.TRUE.equals(s.getIsActive()) || !signCatIds.contains(s.getCategory().getId())) {
                continue;
            }
            Localized<TrafficSignTranslation> t = pick(s, lang);
            String k = key(s.getMediaAsset());
            if (k != null) {
                media.add(k);
            }
            Long sectionId = s.getSection() != null && sectionIds.contains(s.getSection().getId()) ? s.getSection().getId() : null;
            signRows.add(ordered("id", s.getId(), "categoryId", s.getCategory().getId(), "code", s.getCode(),
                    "name", nn(t.get(TrafficSignTranslation::getName)), "description", nn(t.get(TrafficSignTranslation::getDescription)),
                    "mediaKey", k, "sectionId", sectionId, "sort", s.getSortOrder()));
        }
        pack.put("trafficSigns", signRows);

        List<Map<String, Object>> configs = new ArrayList<>();
        Set<Long> activeLcs = lcs.stream().map(m -> (Long) m.get("id")).collect(Collectors.toSet());
        for (MockTestConfig c : mockTestConfigRepository.findByJurisdictionId(jid)) {
            if (!Boolean.TRUE.equals(c.getActive()) || !activeLcs.contains(c.getLicenceCategory().getId())) {
                continue;
            }
            configs.add(ordered("id", c.getId(), "licenceCategoryId", c.getLicenceCategory().getId(),
                    "totalQuestions", c.getTotalQuestions(), "durationMinutes", c.getDurationMinutes(),
                    "passMark", c.getPassMark(), "topicWeights", new TreeMap<>(c.getTopicWeights() == null ? Map.of() : c.getTopicWeights()),
                    "avoidRecentSessions", c.getAvoidRecentSessions()));
        }
        configs.sort(Comparator.comparing(m -> (Long) m.get("licenceCategoryId")));
        pack.put("mockTestConfigs", configs);
        return new Built(pack, media);
    }

    private static <T extends BaseTranslation> Localized<T> pick(Translatable<T> e, String lang) {
        return TextResolver.pick(e.getTranslations(), lang);
    }

    private static String key(MediaAsset a) {
        return a == null ? null : a.getKey();
    }

    private static String nn(String s) {
        return s == null ? "" : s;
    }

    private static List<Long> lcIds(Set<LicenceCategory> s) {
        return s == null ? List.of() : s.stream().map(LicenceCategory::getId).sorted().toList();
    }

    /** LinkedHashMap that keeps nulls (JSON null) and key order. */
    static Map<String, Object> ordered(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) {
            m.put((String) kv[i], kv[i + 1]);
        }
        return m;
    }
}
