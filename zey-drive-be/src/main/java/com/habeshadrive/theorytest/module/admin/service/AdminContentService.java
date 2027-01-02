package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.BaseTranslation;
import com.habeshadrive.theorytest.common.i18n.Translatable;
import com.habeshadrive.theorytest.common.util.CurrentUser;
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
 *
 * <p>Roles: topics, books, sign categories, creating and switching off sections and signs, free access and replacing
 * pictures are admin work (the controller and the guards below). Content staff (DATA_ENTRY) edit the wording and
 * pictures of existing sections and signs; those edits go live at once and are logged for an admin to check
 * ({@link ContentReviewService}). A co-owner also adds new signs; they stay hidden until an admin approves them.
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
    private final ContentReviewService review;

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
        Category c = writer.upsertTopic(d, null, null, false);
        review.record(ContentChange.TOPIC, c.getId(), c.getCode(), "create", null);
        return topic(c, countsByTopic(), null);
    }

    @Transactional
    public TopicAdmin updateTopic(Long id, TopicDraft d) {
        Category c = findTopic(id);
        if (d.getParentId() == null && d.getParentCode() != null && d.getParentCode().isBlank()) {
            c.setParentCategory(null); // parentCode "" = make level 1
            d.setParentCode(null);
        }
        c = writer.upsertTopic(d, c, null, false);
        review.record(ContentChange.TOPIC, c.getId(), c.getCode(), "update", d.getIsFree() == null ? null : "free: " + d.getIsFree());
        return topic(c, countsByTopic(), null);
    }

    @Transactional
    public void deactivateTopic(Long id) {
        Category c = findTopic(id);
        c.setActive(false);
        review.record(ContentChange.TOPIC, c.getId(), c.getCode(), "deactivate", null);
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
        Book b = writer.upsertBook(d, null, false);
        review.record(ContentChange.BOOK, b.getId(), b.getCode(), "create", null);
        return book(b, 0, null);
    }

    @Transactional
    public BookAdmin updateBook(Long id, BookDraft d) {
        Book b = writer.upsertBook(d, findBook(id), false);
        review.record(ContentChange.BOOK, b.getId(), b.getCode(), "update", d.getIsFree() == null ? null : "free: " + d.getIsFree());
        return book(b, 0, null);
    }

    @Transactional
    public void deactivateBook(Long id) {
        Book b = findBook(id);
        b.setActive(false);
        review.record(ContentChange.BOOK, b.getId(), b.getCode(), "deactivate", null);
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
        BookSection s = writer.upsertSection(d, null, false);
        review.record(ContentChange.SECTION, s.getId(), s.getNumber(), "create", null);
        return section(s, true, 0L, null);
    }

    @Transactional
    public SectionAdmin updateSection(Long id, SectionDraft d) {
        BookSection s = findSection(id);
        guardStaffSectionEdit(s, d);
        Map<String, String> titleBefore = texts(s, BookSectionTranslation::getTitle);
        Map<String, String> bodyBefore = texts(s, BookSectionTranslation::getBodyMd);
        Integer sortBefore = s.getSortOrder();
        Integer targetBefore = s.getTargetQuestions();
        Boolean freeBefore = s.getIsFree();
        s = writer.upsertSection(d, s, false);
        List<String> changed = new ArrayList<>();
        langDiff("title", titleBefore, texts(s, BookSectionTranslation::getTitle), changed);
        langDiff("text", bodyBefore, texts(s, BookSectionTranslation::getBodyMd), changed);
        if (!Objects.equals(sortBefore, s.getSortOrder())) {
            changed.add("order");
        }
        if (!Objects.equals(targetBefore, s.getTargetQuestions())) {
            changed.add("question target");
        }
        if (!Objects.equals(freeBefore, s.getIsFree())) {
            changed.add("free access: " + (s.getIsFree() == null ? "as the chapter" : s.getIsFree() ? "free" : "paid"));
        }
        if (!changed.isEmpty()) { // a save with nothing changed is not worth an admin's time
            review.record(ContentChange.SECTION, s.getId(), s.getNumber(), "update", summary(changed));
        }
        review.markItemChecked(ContentChange.SECTION, s.getId());
        return section(s, true, countsBySection().getOrDefault(s.getId(), 0L), null);
    }

    @Transactional
    public void deactivateSection(Long id) {
        BookSection s = findSection(id);
        s.setActive(false);
        review.record(ContentChange.SECTION, s.getId(), s.getNumber(), "deactivate", null);
    }

    /**
     * Content staff edit a section's wording, order and question target. Free access, switching it on or off, its
     * number or chapter and its licence categories decide who sees what, so only an admin changes them. Fields sent
     * unchanged (a full form) are accepted and ignored.
     */
    private void guardStaffSectionEdit(BookSection s, SectionDraft d) {
        if (CurrentUser.isAdmin()) {
            return;
        }
        Boolean wantFree = Boolean.TRUE.equals(d.getInheritFree()) ? null : d.getIsFree() != null ? d.getIsFree() : s.getIsFree();
        if (!Objects.equals(wantFree, s.getIsFree())) {
            throw adminOnly("change free access");
        }
        if (d.getActive() != null && !d.getActive().equals(s.getActive())) {
            throw adminOnly("switch a section on or off");
        }
        boolean moved = (d.getNumber() != null && !d.getNumber().isBlank() && !d.getNumber().trim().equals(s.getNumber()))
                || (d.getBookId() != null && !d.getBookId().equals(s.getBook().getId()))
                || (d.getBookCode() != null && !d.getBookCode().isBlank() && !d.getBookCode().equals(s.getBook().getCode()));
        if (moved) {
            throw adminOnly("renumber a section or move it to another chapter");
        }
        if ((d.getLicenceCategoryIds() != null && !new HashSet<>(d.getLicenceCategoryIds()).equals(new HashSet<>(lcIds(s.getLicenceCategories()))))
                || (d.getLicenceCategories() != null && !new HashSet<>(d.getLicenceCategories()).equals(
                s.getLicenceCategories().stream().map(LicenceCategory::getCode).collect(Collectors.toSet())))) {
            throw adminOnly("change a section's licence categories");
        }
        d.setIsFree(null);
        d.setInheritFree(null);
        d.setActive(null);
        d.setLicenceCategoryIds(null);
        d.setLicenceCategories(null);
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
        TrafficSignCategory c = writer.upsertSignCategory(d, null, false);
        review.record(ContentChange.SIGN_CATEGORY, c.getId(), c.getCode(), "create", null);
        return signCategory(c, 0);
    }

    @Transactional
    public SignCategoryAdmin updateSignCategory(Long id, SignCategoryDraft d) {
        TrafficSignCategory c = signCategoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sign category " + id + " not found"));
        c = writer.upsertSignCategory(d, c, false);
        review.record(ContentChange.SIGN_CATEGORY, c.getId(), c.getCode(), "update", null);
        return signCategory(c, signRepository.findByCategoryIdAndDeletedAtIsNull(id).size());
    }

    @Transactional
    public void deactivateSignCategory(Long id) {
        TrafficSignCategory c = signCategoryRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sign category " + id + " not found"));
        c.setIsActive(false);
        review.record(ContentChange.SIGN_CATEGORY, c.getId(), c.getCode(), "deactivate", null);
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
        boolean admin = CurrentUser.isAdmin();
        if (!admin) {
            if (!CurrentUser.isCoOwner()) {
                throw adminOnly("add a sign");
            }
            d.setActive(false); // whatever the form sent: learners see it after an admin approves it
        }
        TrafficSign s = writer.upsertSign(d, null, false);
        if (admin) {
            review.record(ContentChange.SIGN, s.getId(), s.getCode(), "create", null);
        } else {
            s.setApproval(TrafficSign.APPROVAL_WAITING);
            review.recordHidden(ContentChange.SIGN, s.getId(), s.getCode(), "create", "waits for an admin to approve it");
        }
        return sign(s);
    }

    /** An admin approves a co-owner's new sign (learners see it) or sends it back with a note (it stays hidden). */
    @Transactional
    public SignAdmin decideSign(Long id, SignApprovalRequest r) {
        TrafficSign s = findSign(id);
        if (!CurrentUser.isAdmin()) {
            throw adminOnly("approve a sign");
        }
        if (r == null || r.approved() == null) {
            throw new BadRequestException("approved is required");
        }
        if (!TrafficSign.APPROVAL_WAITING.equals(s.getApproval())) {
            throw new BadRequestException("Sign " + s.getCode() + " is not waiting for approval");
        }
        if (r.approved() && s.getMediaAsset() == null) {
            throw new BadRequestException("Sign " + s.getCode() + " has no picture yet");
        }
        String note = r.note() == null || r.note().isBlank() ? "" : " — " + r.note().trim();
        s.setApproval(r.approved() ? null : TrafficSign.APPROVAL_RETURNED);
        s.setIsActive(r.approved());
        review.record(ContentChange.SIGN, s.getId(), s.getCode(), r.approved() ? "approve" : "return",
                (r.approved() ? "waiting → live" : "waiting → sent back") + note);
        return sign(s);
    }

    @Transactional
    public SignAdmin updateSign(Long id, SignDraft d) {
        TrafficSign s = findSign(id);
        guardStaffSignEdit(s, d);
        String approvalBefore = s.getApproval();
        Map<String, String> nameBefore = texts(s, TrafficSignTranslation::getName);
        Map<String, String> descBefore = texts(s, TrafficSignTranslation::getDescription);
        String mediaBefore = s.getMediaAsset() == null ? null : s.getMediaAsset().getKey();
        Long categoryBefore = s.getCategory().getId();
        Long sectionBefore = s.getSection() == null ? null : s.getSection().getId();
        Integer sortBefore = s.getSortOrder();
        s = writer.upsertSign(d, s, false);
        List<String> changed = new ArrayList<>();
        langDiff("name", nameBefore, texts(s, TrafficSignTranslation::getName), changed);
        langDiff("meaning", descBefore, texts(s, TrafficSignTranslation::getDescription), changed);
        String mediaAfter = s.getMediaAsset() == null ? null : s.getMediaAsset().getKey();
        if (!Objects.equals(mediaBefore, mediaAfter)) {
            changed.add("picture: " + mediaAfter);
        }
        if (!Objects.equals(categoryBefore, s.getCategory().getId())) {
            changed.add("category: " + s.getCategory().getCode());
        }
        if (!Objects.equals(sectionBefore, s.getSection() == null ? null : s.getSection().getId())) {
            changed.add("book section: " + (s.getSection() == null ? "none" : s.getSection().getNumber()));
        }
        if (!Objects.equals(sortBefore, s.getSortOrder())) {
            changed.add("order");
        }
        if (approvalBefore != null && s.getApproval() == null) { // an admin switched it on in the editor
            review.record(ContentChange.SIGN, s.getId(), s.getCode(), "approve", changed.isEmpty() ? null : summary(changed));
        } else if (approvalBefore != null) {
            boolean again = TrafficSign.APPROVAL_RETURNED.equals(approvalBefore) && !CurrentUser.isAdmin();
            if (again) {
                s.setApproval(TrafficSign.APPROVAL_WAITING);
            }
            if (again || !changed.isEmpty()) {
                review.recordHidden(ContentChange.SIGN, s.getId(), s.getCode(), again ? "submit" : "update",
                        changed.isEmpty() ? null : summary(changed));
            }
        } else if (!changed.isEmpty()) { // a save with nothing changed is not worth an admin's time
            review.record(ContentChange.SIGN, s.getId(), s.getCode(), "update", summary(changed));
        }
        review.markItemChecked(ContentChange.SIGN, s.getId());
        return sign(s);
    }

    @Transactional
    public void deactivateSign(Long id) {
        TrafficSign s = findSign(id);
        s.setIsActive(false);
        s.setApproval(null);
        review.record(ContentChange.SIGN, s.getId(), s.getCode(), "deactivate", null);
    }

    /**
     * Content staff edit a sign's name, meaning, picture, category and order. A sign is free when its book section is
     * free, so moving it to another section is admin work, like switching it on or off. In a sign that still waits for
     * approval the section may change: the admin sees it before learners do.
     */
    private void guardStaffSignEdit(TrafficSign s, SignDraft d) {
        if (CurrentUser.isAdmin()) {
            return;
        }
        Long current = s.getSection() == null ? null : s.getSection().getId();
        String currentNo = s.getSection() == null ? null : s.getSection().getNumber();
        boolean hidden = s.getApproval() != null;
        if (!hidden && ((d.getSectionId() != null && !d.getSectionId().equals(current))
                || (d.getSection() != null && !d.getSection().isBlank() && !d.getSection().equals(currentNo)))) {
            throw adminOnly("move a sign to another book section (it decides whether the sign is free)");
        }
        if (d.getActive() != null && !d.getActive().equals(s.getIsActive())) {
            throw adminOnly("switch a sign on or off");
        }
        if (!hidden) {
            d.setSectionId(null);
            d.setSection(null);
        }
        d.setActive(null);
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
                .sort(s.getSortOrder()).active(s.getIsActive())
                .free(s.getSection() == null || s.getSection().isEffectivelyFree()).approval(s.getApproval()).build();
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
        boolean exists = mediaService.find(k).isPresent();
        if (!CurrentUser.isAdmin()) {
            if ("image/svg+xml".equals(MediaService.mimeFor(k))) {
                throw adminOnly("upload SVG files. Use PNG, JPG, WebP or GIF");
            }
            if (exists) {
                throw adminOnly("replace an existing picture. Upload it under a new name");
            }
        }
        try {
            MediaAsset m = mediaService.store(k, file.getBytes());
            review.record(ContentChange.MEDIA, m.getId(), m.getKey(), exists ? "replace" : "upload", null);
            return media(m, exists ? mediaAssetRepository.findUsedKeys().contains(m.getKey()) : false);
        } catch (IOException e) {
            throw new BadRequestException("Could not read the upload: " + e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<MediaAdmin> media(String prefix) {
        Set<String> used = mediaAssetRepository.findUsedKeys();
        return mediaAssetRepository.findAll().stream()
                .filter(m -> prefix == null || prefix.isBlank() || m.getKey().startsWith(prefix))
                .sorted(Comparator.comparing(MediaAsset::getKey)).map(m -> media(m, used.contains(m.getKey()))).toList();
    }

    private MediaAdmin media(MediaAsset m, boolean used) {
        return MediaAdmin.builder().id(m.getId()).key(m.getKey()).mime(m.getMime()).width(m.getWidth())
                .height(m.getHeight()).sha256(m.getSha256()).size(m.getSizeBytes()).storage(m.getStorage())
                .url(mediaService.url(m)).updatedAt(m.getUpdatedAt()).used(used).build();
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

    static ForbiddenException adminOnly(String what) {
        return new ForbiddenException("Only an admin can " + what + ".");
    }

    /** Adds e.g. "text (am, ti)" when any language of a text field changed. */
    static void langDiff(String field, Map<String, String> before, Map<String, String> after, List<String> out) {
        Set<String> langs = new TreeSet<>(before.keySet());
        langs.addAll(after.keySet());
        List<String> changed = langs.stream().filter(l -> !Objects.equals(before.get(l), after.get(l))).toList();
        if (!changed.isEmpty()) {
            out.add(field + " (" + String.join(", ", changed) + ")");
        }
    }

    static String summary(List<String> changed) {
        return "Changed: " + String.join("; ", changed);
    }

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
