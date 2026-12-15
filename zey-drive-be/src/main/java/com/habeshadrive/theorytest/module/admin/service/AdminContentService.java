package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import com.habeshadrive.theorytest.common.i18n.Translatable;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.*;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Admin CRUD for topics, books, sections, traffic signs, media, settings, plus the coverage report.
 * Writes go through {@link ContentWriter}, so the admin and the importer enforce the same rules.
 * DELETE never removes rows: it sets {@code active = false} (CONTRACT §2).
 */
@Service
@RequiredArgsConstructor
public class AdminContentService {

    private final ContentWriter writer;
    private final CategoryRepository categoryRepository;
    private final BookRepository bookRepository;
    private final BookSectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final TrafficSignCategoryRepository signCategoryRepository;
    private final TrafficSignRepository signRepository;
    private final MediaAssetRepository mediaAssetRepository;
    private final MediaService mediaService;
    private final ContentSettingsService settings;

    // ------------------------------------------------------------------ topics

    @Transactional(readOnly = true)
    public List<TopicAdmin> topics() {
        Map<Long, Long> counts = countsByTopic();
        List<Category> all = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        Map<Long, List<Category>> kids = all.stream().filter(c -> c.getParentCategory() != null)
                .collect(Collectors.groupingBy(c -> c.getParentCategory().getId(), LinkedHashMap::new, Collectors.toList()));
        return all.stream().filter(c -> c.getParentCategory() == null)
                .map(c -> topic(c, counts, kids.getOrDefault(c.getId(), List.of()).stream()
                        .map(k -> topic(k, counts, null)).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public TopicAdmin topic(Long id) {
        return topic(findTopic(id), countsByTopic(), null);
    }

    @Transactional
    public TopicAdmin createTopic(TopicDraft d) {
        return topic(writer.upsertTopic(d, null, null, false), countsByTopic(), null);
    }

    @Transactional
    public TopicAdmin updateTopic(Long id, TopicDraft d) {
        Category c = findTopic(id);
        if (d.getParentId() == null && d.getParentCode() != null && d.getParentCode().isBlank()) {
            c.setParentCategory(null); // parentCode "" = make level 1
            d.setParentCode(null);
        }
        return topic(writer.upsertTopic(d, c, null, false), countsByTopic(), null);
    }

    @Transactional
    public void deactivateTopic(Long id) {
        findTopic(id).setActive(false);
    }

    private TopicAdmin topic(Category c, Map<Long, Long> counts, List<TopicAdmin> children) {
        return TopicAdmin.builder().id(c.getId()).code(c.getCode())
                .parentId(c.getParentCategory() == null ? null : c.getParentCategory().getId())
                .parentCode(c.getParentCategory() == null ? null : c.getParentCategory().getCode())
                .name(texts(c, CategoryTranslation::getName)).description(texts(c, CategoryTranslation::getDescription))
                .sort(c.getSortOrder()).isFree(c.getIsFree()).effectiveFree(c.isEffectivelyFree()).icon(c.getIcon())
                .active(c.getActive()).licenceCategoryIds(lcIds(c.getLicenceCategories()))
                .sectionIds(c.getSections().stream().map(BookSection::getId).sorted().toList())
                .sectionNumbers(c.getSections().stream().map(BookSection::getNumber)
                        .sorted(Comparator.comparing(PublicContentService::numberKey)).toList())
                .questionCount(counts.getOrDefault(c.getId(), 0L)).children(children).build();
    }

    private Category findTopic(Long id) {
        return categoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Topic " + id + " not found"));
    }

    // ------------------------------------------------------------------ books and sections

    @Transactional(readOnly = true)
    public List<BookAdmin> books() {
        Map<Long, Long> sectionCounts = sectionRepository.findAll().stream()
                .collect(Collectors.groupingBy(s -> s.getBook().getId(), Collectors.counting()));
        return bookRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(b -> book(b, sectionCounts.getOrDefault(b.getId(), 0L).intValue(), null)).toList();
    }

    /** A book with its full section tree (titles only). */
    @Transactional(readOnly = true)
    public BookAdmin book(Long id) {
        Book b = findBook(id);
        List<BookSection> sections = sectionRepository.findByBookIdOrderBySortOrderAsc(b.getId());
        Map<Long, Long> qCounts = countsBySection();
        Map<Long, List<BookSection>> byParent = new HashMap<>();
        for (BookSection s : sections) {
            byParent.computeIfAbsent(s.getParent() == null ? 0L : s.getParent().getId(), k -> new ArrayList<>()).add(s);
        }
        return book(b, sections.size(), sectionTree(0L, byParent, qCounts));
    }

    private List<SectionAdmin> sectionTree(Long parent, Map<Long, List<BookSection>> byParent, Map<Long, Long> qCounts) {
        List<BookSection> list = new ArrayList<>(byParent.getOrDefault(parent, List.of()));
        list.sort(Comparator.comparing(BookSection::getSortOrder).thenComparing(s -> PublicContentService.numberKey(s.getNumber())));
        return list.stream().map(s -> {
            List<SectionAdmin> kids = sectionTree(s.getId(), byParent, qCounts);
            return section(s, false, qCounts.getOrDefault(s.getId(), 0L), kids.isEmpty() ? null : kids);
        }).toList();
    }

    @Transactional
    public BookAdmin createBook(BookDraft d) {
        return book(writer.upsertBook(d, null, false), 0, null);
    }

    @Transactional
    public BookAdmin updateBook(Long id, BookDraft d) {
        return book(writer.upsertBook(d, findBook(id), false), 0, null);
    }

    @Transactional
    public void deactivateBook(Long id) {
        findBook(id).setActive(false);
    }

    private BookAdmin book(Book b, int sectionCount, List<SectionAdmin> sections) {
        return BookAdmin.builder().id(b.getId()).code(b.getCode()).number(b.getNumber())
                .title(texts(b, BookTranslation::getTitle)).description(texts(b, BookTranslation::getDescription))
                .sort(b.getSortOrder()).isFree(b.getIsFree()).active(b.getActive())
                .licenceCategoryIds(lcIds(b.getLicenceCategories())).sectionCount(sectionCount).sections(sections).build();
    }

    private Book findBook(Long id) {
        return bookRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Book " + id + " not found"));
    }

    @Transactional(readOnly = true)
    public SectionAdmin section(Long id) {
        BookSection s = findSection(id);
        return section(s, true, countsBySection().getOrDefault(s.getId(), 0L), null);
    }

    @Transactional
    public SectionAdmin createSection(SectionDraft d) {
        return section(writer.upsertSection(d, null, false), true, 0L, null);
    }

    @Transactional
    public SectionAdmin updateSection(Long id, SectionDraft d) {
        BookSection s = writer.upsertSection(d, findSection(id), false);
        return section(s, true, countsBySection().getOrDefault(s.getId(), 0L), null);
    }

    @Transactional
    public void deactivateSection(Long id) {
        findSection(id).setActive(false);
    }

    private SectionAdmin section(BookSection s, boolean withBody, long questionCount, List<SectionAdmin> children) {
        return SectionAdmin.builder().id(s.getId()).bookId(s.getBook().getId()).bookCode(s.getBook().getCode())
                .parentId(s.getParent() == null ? null : s.getParent().getId()).number(s.getNumber())
                .title(texts(s, BookSectionTranslation::getTitle))
                .bodyMd(withBody ? texts(s, BookSectionTranslation::getBodyMd) : null)
                .sort(s.getSortOrder()).isFree(s.getIsFree()).effectiveFree(s.isEffectivelyFree()).active(s.getActive())
                .targetQuestions(s.getTargetQuestions()).licenceCategoryIds(lcIds(s.getLicenceCategories()))
                .questionCount(questionCount)
                .signIds(withBody ? signRepository.findBySectionIdAndDeletedAtIsNull(s.getId()).stream()
                        .map(TrafficSign::getId).toList() : null)
                .updatedAt(s.getUpdatedAt()).children(children).build();
    }

    private BookSection findSection(Long id) {
        return sectionRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Section " + id + " not found"));
    }

    // ------------------------------------------------------------------ traffic signs

    @Transactional(readOnly = true)
    public List<SignCategoryAdmin> signCategories() {
        Map<Long, Long> counts = signRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .collect(Collectors.groupingBy(s -> s.getCategory().getId(), Collectors.counting()));
        return signCategoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .map(c -> signCategory(c, counts.getOrDefault(c.getId(), 0L).intValue())).toList();
    }

    @Transactional
    public SignCategoryAdmin createSignCategory(SignCategoryDraft d) {
        return signCategory(writer.upsertSignCategory(d, null, false), 0);
    }

    @Transactional
    public SignCategoryAdmin updateSignCategory(Long id, SignCategoryDraft d) {
        TrafficSignCategory c = signCategoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sign category " + id + " not found"));
        return signCategory(writer.upsertSignCategory(d, c, false), signRepository.findByCategoryIdAndDeletedAtIsNull(id).size());
    }

    @Transactional
    public void deactivateSignCategory(Long id) {
        signCategoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sign category " + id + " not found")).setIsActive(false);
    }

    private SignCategoryAdmin signCategory(TrafficSignCategory c, int count) {
        String key = c.getMediaAsset() == null ? null : c.getMediaAsset().getKey();
        return SignCategoryAdmin.builder().id(c.getId()).code(c.getCode())
                .name(texts(c, TrafficSignCategoryTranslation::getName))
                .description(texts(c, TrafficSignCategoryTranslation::getDescription))
                .sort(c.getSortOrder()).media(key).mediaUrl(mediaService.url(key)).active(c.getIsActive())
                .signCount(count).build();
    }

    @Transactional(readOnly = true)
    public List<SignAdmin> signs(Long categoryId, Long sectionId) {
        return signRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(s -> categoryId == null || s.getCategory().getId().equals(categoryId))
                .filter(s -> sectionId == null || s.getSection() != null && s.getSection().getId().equals(sectionId))
                .map(this::sign).toList();
    }

    @Transactional(readOnly = true)
    public SignAdmin sign(Long id) {
        return sign(findSign(id));
    }

    @Transactional
    public SignAdmin createSign(SignDraft d) {
        return sign(writer.upsertSign(d, null, false));
    }

    @Transactional
    public SignAdmin updateSign(Long id, SignDraft d) {
        return sign(writer.upsertSign(d, findSign(id), false));
    }

    @Transactional
    public void deactivateSign(Long id) {
        findSign(id).setIsActive(false);
    }

    private TrafficSign findSign(Long id) {
        return signRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Traffic sign " + id + " not found"));
    }

    private SignAdmin sign(TrafficSign s) {
        String key = s.getMediaAsset() == null ? null : s.getMediaAsset().getKey();
        return SignAdmin.builder().id(s.getId()).code(s.getCode()).categoryId(s.getCategory().getId())
                .categoryCode(s.getCategory().getCode()).name(texts(s, TrafficSignTranslation::getName))
                .description(texts(s, TrafficSignTranslation::getDescription)).media(key).mediaUrl(mediaService.url(key))
                .sectionId(s.getSection() == null ? null : s.getSection().getId())
                .sectionNumber(s.getSection() == null ? null : s.getSection().getNumber())
                .sort(s.getSortOrder()).active(s.getIsActive()).build();
    }

    // ------------------------------------------------------------------ media

    @Transactional
    public MediaAdmin uploadMedia(String key, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("file is required");
        }
        if (file.getSize() > 10L * 1024 * 1024) {
            throw new BadRequestException("Media files must be at most 10 MB");
        }
        String k = key == null || key.isBlank() ? "uploads/" + file.getOriginalFilename() : key.trim();
        try {
            return media(mediaService.store(k, file.getBytes()));
        } catch (IOException e) {
            throw new BadRequestException("Could not read the upload: " + e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<MediaAdmin> media(String prefix) {
        return mediaAssetRepository.findAll().stream()
                .filter(m -> prefix == null || prefix.isBlank() || m.getKey().startsWith(prefix))
                .sorted(Comparator.comparing(MediaAsset::getKey)).map(this::media).toList();
    }

    private MediaAdmin media(MediaAsset m) {
        return MediaAdmin.builder().id(m.getId()).key(m.getKey()).mime(m.getMime()).width(m.getWidth())
                .height(m.getHeight()).sha256(m.getSha256()).size(m.getSizeBytes()).storage(m.getStorage())
                .url(mediaService.url(m)).updatedAt(m.getUpdatedAt()).build();
    }

    // ------------------------------------------------------------------ settings and markdown

    @Transactional(readOnly = true)
    public SettingsRequest settings() {
        return new SettingsRequest(settings.maxOptions(), settings.freeMockTests());
    }

    @Transactional
    public SettingsRequest updateSettings(SettingsRequest r) {
        if (r.maxOptions() != null) {
            settings.set(ContentSettingsService.MAX_OPTIONS, String.valueOf(r.maxOptions()));
        }
        if (r.freeMockTests() != null) {
            if (r.freeMockTests() < 0) {
                throw new BadRequestException("freeMockTests must be >= 0");
            }
            settings.set(ContentSettingsService.FREE_MOCK_TESTS, String.valueOf(r.freeMockTests()));
        }
        return settings();
    }

    @Transactional(readOnly = true)
    public MarkdownCheck checkMarkdown(String md) {
        List<String> errors = MarkdownDialect.validate(md, writer::mediaExists);
        return new MarkdownCheck(errors.isEmpty(), errors, MarkdownDialect.firstParagraph(md),
                new ArrayList<>(MarkdownDialect.mediaKeys(md)), MarkdownDialect.tableRows(md), MarkdownDialect.proseLength(md));
    }

    // ------------------------------------------------------------------ coverage

    /**
     * Per active section: published questions vs target. Target = targetQuestions override, else 0 for an empty body,
     * else max(3, ceil(proseLength / 400)) + max(tableRows, linked signs). Status: green ≥ target, amber ≥ 50 %,
     * red below.
     */
    @Transactional(readOnly = true)
    public CoverageReport coverage(Long bookId) {
        Map<Long, Long> published = countsBySection();
        Map<Long, Long> all = new HashMap<>();
        Map<Long, Long> signs = new HashMap<>();
        for (Object[] r : signRepository.countActiveBySection()) {
            signs.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        for (Question q : questionRepository.findAll()) {
            if (q.getDeletedAt() == null && Boolean.TRUE.equals(q.getActive())) {
                for (BookSection s : q.getSections()) {
                    all.merge(s.getId(), 1L, Long::sum);
                }
            }
        }
        List<Category> topics = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        Map<Long, List<Long>> topicsBySection = new HashMap<>();
        for (Category c : topics) {
            for (BookSection s : c.getSections()) {
                topicsBySection.computeIfAbsent(s.getId(), k -> new ArrayList<>()).add(c.getId());
            }
        }
        List<CoverageSection> rows = new ArrayList<>();
        int green = 0, amber = 0, red = 0;
        long pubTotal = 0, targetTotal = 0;
        List<BookSection> sections = sectionRepository.findAll().stream()
                .filter(s -> Boolean.TRUE.equals(s.getActive()))
                .filter(s -> bookId == null || s.getBook().getId().equals(bookId))
                .sorted(Comparator.comparing(s -> PublicContentService.numberKey(s.getNumber())))
                .toList();
        for (BookSection s : sections) {
            String body = s.findTranslation("am").map(BookSectionTranslation::getBodyMd).orElse(null);
            int prose = MarkdownDialect.proseLength(body);
            int tableRows = MarkdownDialect.tableRows(body);
            int signCount = signs.getOrDefault(s.getId(), 0L).intValue();
            int target = s.getTargetQuestions() != null ? s.getTargetQuestions() : computedTarget(prose, tableRows, signCount);
            long pub = published.getOrDefault(s.getId(), 0L);
            String status = status(pub, target);
            switch (status) {
                case "green" -> green++;
                case "amber" -> amber++;
                default -> red++;
            }
            pubTotal += pub;
            targetTotal += target;
            rows.add(CoverageSection.builder().id(s.getId()).number(s.getNumber())
                    .title(s.findTranslation("am").map(BookSectionTranslation::getTitle).orElse(null))
                    .bookId(s.getBook().getId()).bookCode(s.getBook().getCode()).depth(s.getNumber().split("\\.").length - 1)
                    .published(pub).unpublished(Math.max(0, all.getOrDefault(s.getId(), 0L) - pub)).target(target)
                    .targetOverride(s.getTargetQuestions()).status(status).proseLength(prose).tableRows(tableRows)
                    .signs(signCount).topicIds(topicsBySection.getOrDefault(s.getId(), List.of())).build());
        }
        Map<Long, CoverageSection> byId = rows.stream().collect(Collectors.toMap(CoverageSection::id, Function.identity()));
        List<CoverageTopic> topicRows = new ArrayList<>();
        for (Category c : topics) {
            long pub = 0;
            int target = 0;
            for (BookSection s : c.getSections()) {
                CoverageSection row = byId.get(s.getId());
                if (row != null) {
                    pub += row.published();
                    target += row.target();
                }
            }
            topicRows.add(CoverageTopic.builder().topicId(c.getId()).code(c.getCode())
                    .name(c.findTranslation("am").map(CategoryTranslation::getName).orElse(c.getCode()))
                    .parentId(c.getParentCategory() == null ? null : c.getParentCategory().getId())
                    .published(pub).target(target).status(status(pub, target)).build());
        }
        return CoverageReport.builder()
                .totals(CoverageTotals.builder().sections(rows.size()).green(green).amber(amber).red(red)
                        .published(pubTotal).target(targetTotal).build())
                .sections(rows).topics(topicRows).build();
    }

    public static int computedTarget(int proseLength, int tableRows, int signs) {
        if (proseLength == 0 && tableRows == 0 && signs == 0) {
            return 0;
        }
        return Math.max(3, (int) Math.ceil(proseLength / 400.0)) + Math.max(tableRows, signs);
    }

    public static String status(long published, int target) {
        if (published >= target) {
            return "green";
        }
        return published * 2 >= target ? "amber" : "red";
    }

    // ------------------------------------------------------------------ helpers

    private Map<Long, Long> countsByTopic() {
        Map<Long, Long> m = new HashMap<>();
        for (Object[] r : questionRepository.countPublishedByTopic()) {
            m.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        return m;
    }

    private Map<Long, Long> countsBySection() {
        Map<Long, Long> m = new HashMap<>();
        for (Object[] r : questionRepository.countPublishedBySection()) {
            m.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        return m;
    }

    static <T extends BaseTranslation> Map<String, String> texts(Translatable<T> e, Function<T, String> field) {
        Map<String, String> m = new LinkedHashMap<>();
        e.getTranslations().stream()
                .sorted(Comparator.comparing(t -> t.getLanguage().getSortOrder() == null ? 0 : t.getLanguage().getSortOrder()))
                .forEach(t -> {
                    String v = field.apply(t);
                    if (v != null) {
                        m.put(t.getLanguageCode(), v);
                    }
                });
        return m;
    }

    static List<Long> lcIds(Set<LicenceCategory> s) {
        return s == null ? List.of() : s.stream().map(LicenceCategory::getId).sorted().toList();
    }
}
