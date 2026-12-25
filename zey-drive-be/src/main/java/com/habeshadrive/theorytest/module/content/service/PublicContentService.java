package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.entitlement.EntitlementChecker;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.ContentText;
import com.habeshadrive.theorytest.common.i18n.Localized;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.dto.PublicContentDtos.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers.Lesson;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Public read API for the web and online use (CONTRACT §1: resolved strings, {@code ?lang}, {@code fallback}).
 * Locked sections (not free, caller not premium) return only their first paragraph with {@code locked: true}.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PublicContentService {

    private final CategoryRepository categoryRepository;
    private final BookRepository bookRepository;
    private final BookSectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final TrafficSignCategoryRepository signCategoryRepository;
    private final TrafficSignRepository signRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final LessonNumbers lessonNumbers;
    private final ContentText text;
    private final MediaService mediaService;
    private final ContentSettingsService settings;
    private final EntitlementChecker entitlementChecker;

    // ------------------------------------------------------------------ topics

    public List<TopicView> topics(Long licenceCategoryId) {
        Long filter = licenceCategoryRepository.contentFilter(licenceCategoryId);
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] r : questionRepository.countPublishedByTopic()) {
            counts.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        List<Category> all = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(ContentAccess::topicLive)
                .filter(c -> ContentAccess.topicAvailable(c, filter))
                .toList();
        Map<Long, List<Category>> children = all.stream().filter(c -> c.getParentCategory() != null)
                .collect(Collectors.groupingBy(c -> c.getParentCategory().getId(), LinkedHashMap::new, Collectors.toList()));
        List<TopicView> out = new ArrayList<>();
        for (Category c : all) {
            if (c.getParentCategory() != null) {
                continue;
            }
            List<TopicView> kids = children.getOrDefault(c.getId(), List.of()).stream()
                    .map(k -> topicView(k, counts.getOrDefault(k.getId(), 0L), null)).toList();
            long total = counts.getOrDefault(c.getId(), 0L) + kids.stream().mapToLong(TopicView::questionCount).sum();
            out.add(topicView(c, total, kids));
        }
        return out;
    }

    private TopicView topicView(Category c, long count, List<TopicView> children) {
        Localized<CategoryTranslation> t = text.pick(c);
        return TopicView.builder()
                .id(c.getId()).code(c.getCode())
                .parentId(c.getParentCategory() == null ? null : c.getParentCategory().getId())
                .name(t.get(CategoryTranslation::getName)).description(t.get(CategoryTranslation::getDescription))
                .icon(c.getIcon()).sort(c.getSortOrder()).isFree(c.isEffectivelyFree()).questionCount(count)
                .licenceCategoryIds(ids(c.getLicenceCategories()))
                .sectionIds(c.getSections().stream().map(BookSection::getId).sorted().toList())
                .fallback(t.fallbackFlag()).children(children).build();
    }

    // ------------------------------------------------------------------ books

    public List<BookView> books(Long licenceCategoryId) {
        Long filter = licenceCategoryRepository.contentFilter(licenceCategoryId);
        List<BookSection> active = sectionRepository.findAll().stream().filter(s -> Boolean.TRUE.equals(s.getActive()))
                .toList();
        Map<Long, Long> sectionCounts = active.stream()
                .collect(Collectors.groupingBy(s -> s.getBook().getId(), Collectors.counting()));
        // Sections marked free on their own, so a paid chapter with free sections can say "partly free".
        Map<Long, Long> freeCounts = active.stream().filter(s -> Boolean.TRUE.equals(s.getIsFree()))
                .collect(Collectors.groupingBy(s -> s.getBook().getId(), Collectors.counting()));
        return bookRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .filter(b -> Boolean.TRUE.equals(b.getActive()))
                .filter(b -> ContentAccess.scopeAllows(b.getLicenceCategories(), filter))
                .map(b -> bookView(b, sectionCounts.getOrDefault(b.getId(), 0L).intValue(),
                        freeCounts.getOrDefault(b.getId(), 0L).intValue(), null))
                .toList();
    }

    public BookView book(String idOrCode, Long licenceCategoryId) {
        Book b = findBook(idOrCode);
        Long filter = licenceCategoryRepository.contentFilter(licenceCategoryId);
        boolean premium = premium();
        List<BookSection> sections = sectionRepository.findByBookIdOrderBySortOrderAsc(b.getId()).stream()
                .filter(s -> Boolean.TRUE.equals(s.getActive()))
                .filter(s -> ContentAccess.sectionAvailable(s, filter))
                .toList();
        int freeCount = (int) sections.stream().filter(s -> Boolean.TRUE.equals(s.getIsFree())).count();
        return bookView(b, sections.size(), freeCount, tree(sections, premium, lessonNumbers.all()));
    }

    private List<SectionNode> tree(List<BookSection> sections, boolean premium, Map<Long, Lesson> lessons) {
        Map<Long, List<BookSection>> byParent = new HashMap<>();
        Set<Long> present = sections.stream().map(BookSection::getId).collect(Collectors.toSet());
        for (BookSection s : sections) {
            Long pid = s.getParent() != null && present.contains(s.getParent().getId()) ? s.getParent().getId() : 0L;
            byParent.computeIfAbsent(pid, k -> new ArrayList<>()).add(s);
        }
        return nodes(0L, byParent, premium, lessons);
    }

    private List<SectionNode> nodes(Long parent, Map<Long, List<BookSection>> byParent, boolean premium,
                                    Map<Long, Lesson> lessons) {
        List<BookSection> list = new ArrayList<>(byParent.getOrDefault(parent, List.of()));
        list.sort(Comparator.comparing(s -> lesson(s, lessons)));
        List<SectionNode> out = new ArrayList<>();
        for (BookSection s : list) {
            Localized<BookSectionTranslation> t = text.pick(s);
            boolean free = s.isEffectivelyFree();
            List<SectionNode> kids = nodes(s.getId(), byParent, premium, lessons);
            out.add(SectionNode.builder().id(s.getId()).bookId(s.getBook().getId())
                    .parentId(s.getParent() == null ? null : s.getParent().getId())
                    .number(s.getNumber()).lesson(lesson(s, lessons)).title(t.get(BookSectionTranslation::getTitle)).sort(s.getSortOrder())
                    .isFree(free).locked(!free && !premium).licenceCategoryIds(ids(s.getLicenceCategories()))
                    .fallback(t.fallbackFlag()).children(kids.isEmpty() ? null : kids).build());
        }
        return out;
    }

    private BookView bookView(Book b, int sectionCount, int freeSectionCount, List<SectionNode> sections) {
        Localized<BookTranslation> t = text.pick(b);
        return BookView.builder().id(b.getId()).code(b.getCode()).number(b.getNumber())
                .title(t.get(BookTranslation::getTitle)).description(t.get(BookTranslation::getDescription))
                .sort(b.getSortOrder()).isFree(Boolean.TRUE.equals(b.getIsFree()))
                .licenceCategoryIds(ids(b.getLicenceCategories())).sectionCount(sectionCount)
                .freeSectionCount(freeSectionCount).fallback(t.fallbackFlag()).sections(sections).build();
    }

    // ------------------------------------------------------------------ section body

    public SectionView section(String idOrNumber) {
        BookSection s = findSection(idOrNumber);
        if (!ContentAccess.sectionLive(s)) {
            throw new ResourceNotFoundException("Section " + idOrNumber + " not found");
        }
        boolean free = s.isEffectivelyFree();
        boolean locked = !free && !premium();
        Localized<BookSectionTranslation> t = text.pick(s);
        String body = t.get(BookSectionTranslation::getBodyMd);
        if (locked) {
            body = MarkdownDialect.firstParagraph(body);
        }
        Map<Long, Lesson> lessons = lessonNumbers.all();
        List<BookSection> ordered = sectionRepository.findByBookIdOrderBySortOrderAsc(s.getBook().getId()).stream()
                .filter(x -> Boolean.TRUE.equals(x.getActive()))
                .sorted(Comparator.comparing((BookSection x) -> lesson(x, lessons)))
                .toList();
        int idx = -1;
        for (int i = 0; i < ordered.size(); i++) {
            if (ordered.get(i).getId().equals(s.getId())) {
                idx = i;
            }
        }
        long qCount = 0;
        for (Object[] r : questionRepository.countPublishedBySection()) {
            if (((Number) r[0]).longValue() == s.getId()) {
                qCount = ((Number) r[1]).longValue();
            }
        }
        List<Long> topicIds = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(c -> c.getSections().stream().anyMatch(x -> x.getId().equals(s.getId())))
                .map(Category::getId).toList();
        return SectionView.builder().id(s.getId()).bookId(s.getBook().getId()).bookCode(s.getBook().getCode())
                .bookNumber(s.getBook().getNumber()).lesson(lesson(s, lessons))
                .parentId(s.getParent() == null ? null : s.getParent().getId()).number(s.getNumber())
                .title(t.get(BookSectionTranslation::getTitle)).sort(s.getSortOrder()).isFree(free).locked(locked)
                .bodyMd(body).mediaBaseUrl(mediaService.mediaBaseUrl()).questionCount(qCount).topicIds(topicIds)
                .previous(idx > 0 ? ref(ordered.get(idx - 1), lessons) : null)
                .next(idx >= 0 && idx < ordered.size() - 1 ? ref(ordered.get(idx + 1), lessons) : null)
                .fallback(t.fallbackFlag()).build();
    }

    private static Integer lesson(BookSection s, Map<Long, Lesson> lessons) {
        return lessons.get(s.getId()).lesson();
    }

    private SectionRef ref(BookSection s, Map<Long, Lesson> lessons) {
        return new SectionRef(s.getId(), s.getNumber(), lesson(s, lessons), text.pick(s).get(BookSectionTranslation::getTitle));
    }

    // ------------------------------------------------------------------ traffic signs

    public List<SignCategoryView> trafficSigns() {
        boolean premium = premium();
        Map<Long, Lesson> lessons = lessonNumbers.all();
        Map<Long, List<TrafficSign>> byCategory = signRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(s -> Boolean.TRUE.equals(s.getIsActive()))
                .collect(Collectors.groupingBy(s -> s.getCategory().getId(), LinkedHashMap::new, Collectors.toList()));
        return signCategoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()))
                .map(c -> {
                    Localized<TrafficSignCategoryTranslation> t = text.pick(c);
                    String key = c.getMediaAsset() == null ? null : c.getMediaAsset().getKey();
                    return SignCategoryView.builder().id(c.getId()).code(c.getCode())
                            .name(t.get(TrafficSignCategoryTranslation::getName))
                            .description(t.get(TrafficSignCategoryTranslation::getDescription))
                            .sort(c.getSortOrder()).mediaKey(key).mediaUrl(mediaService.url(key))
                            .fallback(t.fallbackFlag())
                            .signs(byCategory.getOrDefault(c.getId(), List.of()).stream().map(s -> signView(s, premium, lessons)).toList())
                            .build();
                }).toList();
    }

    public SignView trafficSign(Long id) {
        TrafficSign s = signRepository.findByIdAndDeletedAtIsNull(id)
                .filter(x -> Boolean.TRUE.equals(x.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Traffic sign " + id + " not found"));
        return signView(s, premium(), lessonNumbers.all());
    }

    /**
     * A sign is free when its handbook section is (a sign without a section is free), like the question and section rules.
     * A locked sign keeps its name but not its picture or meaning, as a locked section keeps only its first paragraph.
     */
    private SignView signView(TrafficSign s, boolean premium, Map<Long, Lesson> lessons) {
        Localized<TrafficSignTranslation> t = text.pick(s);
        boolean free = s.getSection() == null || s.getSection().isEffectivelyFree();
        boolean locked = !free && !premium;
        String key = locked || s.getMediaAsset() == null ? null : s.getMediaAsset().getKey();
        return SignView.builder().id(s.getId()).categoryId(s.getCategory().getId()).code(s.getCode())
                .name(t.get(TrafficSignTranslation::getName))
                .description(locked ? null : t.get(TrafficSignTranslation::getDescription))
                .mediaKey(key).mediaUrl(mediaService.url(key)).isFree(free).locked(locked)
                .sectionId(s.getSection() == null ? null : s.getSection().getId())
                .sectionNumber(s.getSection() == null ? null : s.getSection().getNumber())
                .section(s.getSection() == null ? null
                        : LessonNumbers.refs(List.of(s.getSection()), lessons).stream().findFirst().orElse(null))
                .sort(s.getSortOrder()).fallback(t.fallbackFlag()).build();
    }

    // ------------------------------------------------------------------ licence categories / settings

    public List<LicenceCategoryView> licenceCategories() {
        return licenceCategoryRepository.findByJurisdictionIdAndActiveTrueOrderBySortOrderAsc(settings.defaultJurisdiction().getId())
                .stream().map(lc -> {
                    Localized<LicenceCategoryTranslation> t = text.pick(lc);
                    return LicenceCategoryView.builder().id(lc.getId()).code(lc.getCode())
                            .name(t.get(LicenceCategoryTranslation::getName))
                            .description(t.get(LicenceCategoryTranslation::getDescription))
                            .sort(lc.getSortOrder()).isDefault(lc.getIsDefault())
                            .questionCount(questionRepository.countPublishedForLicenceCategory(lc.getId()))
                            .fallback(t.fallbackFlag()).build();
                }).toList();
    }

    public SettingsView settings() {
        return SettingsView.builder().maxOptions(settings.maxOptions()).freeMockTests(settings.freeMockTests())
                .mediaBaseUrl(mediaService.mediaBaseUrl()).build();
    }

    // ------------------------------------------------------------------ helpers

    private boolean premium() {
        UUID user = CurrentUser.idOrNull();
        return user != null && (CurrentUser.isStaff() || entitlementChecker.isPremium(user));
    }

    private Book findBook(String idOrCode) {
        Optional<Book> b = idOrCode.matches("\\d+") && idOrCode.length() < 10
                ? bookRepository.findById(Long.parseLong(idOrCode)) : Optional.empty();
        return b.or(() -> bookRepository.findByCode(idOrCode))
                .filter(x -> Boolean.TRUE.equals(x.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Book " + idOrCode + " not found"));
    }

    /** "12" → id 12; "1.1.1" → by number. */
    private BookSection findSection(String idOrNumber) {
        Optional<BookSection> s = idOrNumber.contains(".") ? sectionRepository.findByNumber(idOrNumber)
                : idOrNumber.matches("\\d+") ? sectionRepository.findById(Long.parseLong(idOrNumber)) : Optional.empty();
        return s.orElseThrow(() -> new ResourceNotFoundException("Section " + idOrNumber + " not found"));
    }

    static List<Long> ids(Set<LicenceCategory> set) {
        return set == null ? List.of() : set.stream().map(LicenceCategory::getId).sorted().toList();
    }

    /** "1.10.2" sorts after "1.9" */
    public static String numberKey(String number) {
        StringBuilder sb = new StringBuilder();
        for (String part : number.split("\\.")) {
            sb.append(String.format("%05d", part.matches("\\d+") ? Integer.parseInt(part) : 0)).append('.');
        }
        return sb.toString();
    }
}
