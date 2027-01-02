package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.i18n.TranslationDescriptors;
import com.habeshadrive.theorytest.common.i18n.TranslationService;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.*;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

import static com.habeshadrive.theorytest.module.content.service.ContentDrafts.blank;

/**
 * Creates and updates content from {@link ContentDrafts}. Used by the admin API and the importer, so both apply
 * the same rules. Every method validates its input and throws {@link ContentValidationException} on violations.
 * Null draft fields leave the stored value unchanged (except where noted).
 * <p>{@code importMode} is true for the importer: new or changed translations (non-Amharic text) are stored as
 * drafts that a reviewer publishes in the backoffice.
 */
@Service
@RequiredArgsConstructor
public class ContentWriter {

    private final CategoryRepository categoryRepository;
    private final BookRepository bookRepository;
    private final BookSectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final OptionRepository optionRepository;
    private final ExplanationRepository explanationRepository;
    private final TrafficSignCategoryRepository signCategoryRepository;
    private final TrafficSignRepository signRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final LanguageRepository languageRepository;
    private final TranslationService translations;
    private final MediaService mediaService;
    private final ContentSettingsService settings;
    private final EntityManager entityManager;

    public Set<String> languageCodes() {
        return languageRepository.findByDeletedAtIsNull().stream().map(Language::getCode).collect(Collectors.toSet());
    }

    // ------------------------------------------------------------------ licence categories

    @Transactional
    public LicenceCategory upsertLicenceCategory(LicenceCategoryDraft d) {
        Jurisdiction j = settings.defaultJurisdiction();
        LicenceCategory lc = licenceCategoryRepository.findByJurisdictionIdAndCode(j.getId(), d.getCode())
                .orElseGet(() -> LicenceCategory.builder().jurisdiction(j).code(d.getCode()).build());
        if (d.getSort() != null) {
            lc.setSortOrder(d.getSort());
        }
        if (d.getActive() != null) {
            lc.setActive(d.getActive());
        }
        if (Boolean.TRUE.equals(d.getIsDefault()) && !Boolean.TRUE.equals(lc.getIsDefault())) {
            licenceCategoryRepository.findByJurisdictionIdAndIsDefaultTrue(j.getId()).ifPresent(other -> {
                other.setIsDefault(false);
                licenceCategoryRepository.saveAndFlush(other);
            });
        }
        if (d.getIsDefault() != null) {
            lc.setIsDefault(d.getIsDefault());
        }
        translations.applyMap(lc, TranslationDescriptors.LICENCE_CATEGORIES,
                ContentDrafts.byLanguage(fields("name", d.getName(), "description", d.getDescription())), true);
        translations.requireSource(lc, "licence category " + d.getCode());
        return licenceCategoryRepository.save(lc);
    }

    // ------------------------------------------------------------------ topics

    /**
     * @param existing     the topic to update, or null to create
     * @param warnings     receives "section X not found" warnings for section numbers (import); null = strict
     */
    @Transactional
    public Category upsertTopic(TopicDraft d, Category existing, List<String> warnings, boolean importMode) {
        List<String> errors = new ArrayList<>();
        Category c = existing;
        if (c == null) {
            if (blank(d.getCode())) {
                errors.add("code is required");
            } else if (categoryRepository.findByCode(d.getCode()).isPresent()) {
                errors.add("topic code '" + d.getCode() + "' already exists");
            }
            if (blank(ContentDrafts.am(d.getName()))) {
                errors.add("name.am is required");
            }
        } else if (!blank(d.getCode()) && !d.getCode().equals(c.getCode())
                && categoryRepository.findByCode(d.getCode()).isPresent()) {
            errors.add("topic code '" + d.getCode() + "' already exists");
        }
        Category parent = null;
        boolean parentGiven = d.getParentId() != null || !blank(d.getParentCode());
        if (parentGiven) {
            parent = d.getParentId() != null ? categoryRepository.findById(d.getParentId()).orElse(null)
                    : categoryRepository.findByCode(d.getParentCode()).orElse(null);
            if (parent == null) {
                errors.add("parent topic '" + (d.getParentId() != null ? d.getParentId() : d.getParentCode()) + "' does not exist");
            } else if (parent.getParentCategory() != null) {
                errors.add("topics have two levels: the parent '" + parent.getCode() + "' is itself a child");
            } else if (c != null && parent.getId().equals(c.getId())) {
                errors.add("a topic cannot be its own parent");
            }
        }
        Set<LicenceCategory> scope = resolveLicenceCategories(d.getLicenceCategoryIds(), d.getLicenceCategories(), errors);
        Set<BookSection> sections = resolveSections(d.getSectionIds(), d.getSections(), errors, warnings);
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(d.getCode(), errors);
        }
        if (c == null) {
            c = Category.builder().jurisdiction(settings.defaultJurisdiction()).code(d.getCode()).build();
        } else if (!blank(d.getCode())) {
            c.setCode(d.getCode());
        }
        if (parentGiven) {
            c.setParentCategory(parent);
        }
        if (d.getSort() != null) {
            c.setSortOrder(d.getSort());
        }
        if (d.getIsFree() != null) {
            c.setIsFree(d.getIsFree());
        }
        if (d.getIcon() != null) {
            c.setIcon(blank(d.getIcon()) ? null : d.getIcon());
        }
        if (d.getActive() != null) {
            c.setActive(d.getActive());
        }
        if (scope != null) {
            c.getLicenceCategories().clear();
            c.getLicenceCategories().addAll(scope);
        }
        if (sections != null) {
            c.getSections().clear();
            c.getSections().addAll(sections);
        }
        translations.applyMap(c, TranslationDescriptors.CATEGORIES,
                ContentDrafts.byLanguage(fields("name", d.getName(), "description", d.getDescription())), importMode);
        translations.requireSource(c, "topic " + c.getCode());
        return categoryRepository.save(c);
    }

    // ------------------------------------------------------------------ books

    @Transactional
    public Book upsertBook(BookDraft d, Book existing, boolean importMode) {
        List<String> errors = new ArrayList<>();
        Book b = existing;
        if (b == null) {
            if (blank(d.getCode())) {
                errors.add("code is required");
            } else if (bookRepository.findByCode(d.getCode()).isPresent()) {
                errors.add("book code '" + d.getCode() + "' already exists");
            }
            if (blank(d.getNumber())) {
                errors.add("number is required");
            }
            if (blank(ContentDrafts.am(d.getTitle()))) {
                errors.add("title.am is required");
            }
        }
        if (!blank(d.getNumber())) {
            if (!d.getNumber().matches("\\d+")) {
                errors.add("book number must be digits, e.g. \"1\"");
            }
            bookRepository.findByNumber(d.getNumber()).ifPresent(other -> {
                if (existing == null || !other.getId().equals(existing.getId())) {
                    errors.add("book number '" + d.getNumber() + "' is already used by " + other.getCode());
                }
            });
        }
        Set<LicenceCategory> scope = resolveLicenceCategories(d.getLicenceCategoryIds(), d.getLicenceCategories(), errors);
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(d.getCode(), errors);
        }
        if (b == null) {
            b = Book.builder().code(d.getCode()).number(d.getNumber()).build();
        }
        if (!blank(d.getCode())) {
            b.setCode(d.getCode());
        }
        if (!blank(d.getNumber())) {
            b.setNumber(d.getNumber());
        }
        if (d.getSort() != null) {
            b.setSortOrder(d.getSort());
        } else if (existing == null && b.getNumber() != null && b.getNumber().matches("\\d+")) {
            b.setSortOrder(Integer.parseInt(b.getNumber()) * 10);
        }
        if (d.getIsFree() != null) {
            b.setIsFree(d.getIsFree());
        }
        if (d.getActive() != null) {
            b.setActive(d.getActive());
        }
        if (scope != null) {
            b.getLicenceCategories().clear();
            b.getLicenceCategories().addAll(scope);
        }
        translations.applyMap(b, TranslationDescriptors.BOOKS,
                ContentDrafts.byLanguage(fields("title", d.getTitle(), "description", d.getDescription())), importMode);
        translations.requireSource(b, "book " + b.getCode());
        return bookRepository.save(b);
    }

    // ------------------------------------------------------------------ sections

    /** Parent number of "1.1.1" is "1.1"; of "1.1" it is "1" (the book itself → no parent section). */
    public static String parentNumber(String number) {
        int i = number.lastIndexOf('.');
        return i < 0 ? null : number.substring(0, i);
    }

    @Transactional
    public BookSection upsertSection(SectionDraft d, BookSection existing, boolean importMode) {
        List<String> errors = new ArrayList<>();
        String number = !blank(d.getNumber()) ? d.getNumber().trim() : existing != null ? existing.getNumber() : null;
        if (number == null) {
            errors.add("number is required");
            throw ContentValidationException.of(null, errors);
        }
        if (!number.matches("\\d+(\\.\\d+)+")) {
            errors.add("section number must look like 1.1 or 1.1.1");
        }
        if (existing == null && sectionRepository.findByNumber(number).isPresent()) {
            errors.add("section '" + number + "' already exists");
        }
        if (existing != null && !number.equals(existing.getNumber())) {
            sectionRepository.findByNumber(number).ifPresent(o -> errors.add("section '" + number + "' already exists"));
        }
        if (existing == null && blank(ContentDrafts.am(d.getTitle()))) {
            errors.add("title.am is required");
        }
        Book book = null;
        if (d.getBookId() != null) {
            book = bookRepository.findById(d.getBookId()).orElse(null);
        } else if (!blank(d.getBookCode())) {
            book = bookRepository.findByCode(d.getBookCode()).orElse(null);
        } else if (existing != null && blank(d.getNumber())) {
            book = existing.getBook();
        } else if (number.contains(".")) {
            book = bookRepository.findByNumber(number.substring(0, number.indexOf('.'))).orElse(null);
        }
        if (book == null) {
            errors.add("book for section '" + number + "' does not exist (create the chapter first)");
        } else if (!number.startsWith(book.getNumber() + ".")) {
            errors.add("section '" + number + "' does not belong to book " + book.getCode() + " (number " + book.getNumber() + ")");
        }
        BookSection parent = null;
        String parentNo = parentNumber(number);
        if (book != null && parentNo != null && !parentNo.equals(book.getNumber())) {
            parent = sectionRepository.findByNumber(parentNo).orElse(null);
            if (parent == null) {
                errors.add("parent section '" + parentNo + "' does not exist (create it first)");
            }
        }
        if (d.getTargetQuestions() != null && d.getTargetQuestions() < 0) {
            errors.add("targetQuestions must be >= 0");
        }
        if (d.getBodyMd() != null) {
            d.getBodyMd().forEach((lang, md) -> MarkdownDialect.validate(md, this::mediaExists)
                    .forEach(e -> errors.add("body [" + lang + "] " + e)));
        }
        Set<LicenceCategory> scope = resolveLicenceCategories(d.getLicenceCategoryIds(), d.getLicenceCategories(), errors);
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(number, errors);
        }
        BookSection s = existing != null ? existing : BookSection.builder().number(number).build();
        s.setNumber(number);
        s.setBook(book);
        s.setParent(parent);
        if (d.getSort() != null) {
            s.setSortOrder(d.getSort());
        } else if (existing == null) {
            String last = number.substring(number.lastIndexOf('.') + 1);
            s.setSortOrder(Integer.parseInt(last) * 10);
        }
        if (Boolean.TRUE.equals(d.getInheritFree())) {
            s.setIsFree(null);
        } else if (d.getIsFree() != null) {
            s.setIsFree(d.getIsFree());
        }
        if (d.getActive() != null) {
            s.setActive(d.getActive());
        }
        if (d.getTargetQuestions() != null) {
            s.setTargetQuestions(d.getTargetQuestions());
        }
        if (scope != null) {
            s.getLicenceCategories().clear();
            s.getLicenceCategories().addAll(scope);
        }
        translations.applyMap(s, TranslationDescriptors.BOOK_SECTIONS,
                ContentDrafts.byLanguage(fields("title", d.getTitle(), "bodyMd", d.getBodyMd())), importMode);
        translations.requireSource(s, "section " + number);
        return sectionRepository.save(s);
    }

    // ------------------------------------------------------------------ questions

    /**
     * @param existing   the question to update, or null to create
     * @param importMode imports require at least one section and default to status draft; the admin defaults to
     *                   published (CONTRACT §3.1) and needs a section only when published
     */
    @Transactional
    public Question upsertQuestion(QuestionDraft d, Question existing, boolean importMode) {
        if (d.getStatus() == null) {
            d.setStatus(existing != null ? existing.getStatus() : importMode ? Question.STATUS_DRAFT : Question.STATUS_PUBLISHED);
        }
        if (d.getType() == null) {
            d.setType(existing != null ? existing.getQuestionType() : Question.TYPE_SINGLE_CHOICE);
        }
        // Fill unchanged parts from the stored question so partial admin updates validate as a whole.
        if (existing != null) {
            if (d.getTopicId() == null && blank(d.getTopic())) {
                d.setTopicId(existing.getCategory().getId());
            }
            if (d.getSectionIds() == null && d.getSections() == null) {
                d.setSectionIds(existing.getSections().stream().map(BookSection::getId).toList());
            }
            if (d.getText() == null) {
                d.setText(sourceMap(existing.getTranslations().stream().collect(Collectors.toMap(
                        t -> t.getLanguageCode(), QuestionTranslation::getQuestionText, (a, b) -> a, LinkedHashMap::new))));
            }
            if (d.getOptions() == null || d.getOptions().isEmpty()) {
                d.setOptions(optionRepository.findByQuestionIdAndDeletedAtIsNullOrderByPosition(existing.getId()).stream()
                        .map(o -> OptionDraft.builder().id(o.getId()).correct(o.getIsCorrect())
                                .media(o.getMediaAsset() == null ? null : o.getMediaAsset().getKey())
                                .text(o.getTranslations().stream().collect(Collectors.toMap(t -> t.getLanguageCode(),
                                        OptionTranslation::getText, (a, b) -> a, LinkedHashMap::new)))
                                .build()).collect(Collectors.toCollection(ArrayList::new)));
            }
            if (d.getExplanation() == null) {
                explanationRepository.findByQuestionIdAndDeletedAtIsNull(existing.getId()).ifPresent(e ->
                        d.setExplanation(e.getTranslations().stream().collect(Collectors.toMap(t -> t.getLanguageCode(),
                                ExplanationTranslation::getBody, (a, b) -> a, LinkedHashMap::new))));
            }
            if (d.getMedia() == null && existing.getMediaAsset() != null) {
                d.setMedia(existing.getMediaAsset().getKey());
            }
        }
        Category topic = d.getTopicId() != null ? categoryRepository.findById(d.getTopicId()).orElse(null)
                : blank(d.getTopic()) ? null : categoryRepository.findByCode(d.getTopic()).orElse(null);
        List<String> missing = new ArrayList<>();
        Set<BookSection> sections = new LinkedHashSet<>();
        if (d.getSectionIds() != null) {
            for (Long id : d.getSectionIds()) {
                sectionRepository.findById(id).ifPresentOrElse(sections::add, () -> missing.add(String.valueOf(id)));
            }
        }
        if (d.getSections() != null) {
            for (String n : d.getSections()) {
                sectionRepository.findByNumber(n).ifPresentOrElse(sections::add, () -> missing.add(n));
            }
        }
        List<String> errors = new ArrayList<>(QuestionRules.validate(d, settings.maxOptions(), importMode,
                topic != null, missing, this::mediaExists, languageCodes()));
        if (existing == null && !blank(d.getCode()) && questionRepository.findByCode(d.getCode()).isPresent()) {
            errors.add("question code '" + d.getCode() + "' already exists");
        }
        if (existing != null && !blank(d.getCode()) && !d.getCode().equals(existing.getCode())
                && questionRepository.findByCode(d.getCode()).isPresent()) {
            errors.add("question code '" + d.getCode() + "' already exists");
        }
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(d.getCode() != null ? d.getCode() : existing != null ? existing.getCode() : null, errors);
        }

        Question q = existing != null ? existing : new Question();
        if (!blank(d.getCode())) {
            q.setCode(d.getCode());
        } else if (existing == null) {
            // admin create without a code: q-<primary section>-<random>, e.g. q-1.1.1-a3f9c2
            String section = d.getSections() != null && !d.getSections().isEmpty() ? d.getSections().get(0)
                    : d.getSectionIds() != null && !d.getSectionIds().isEmpty()
                    ? sectionRepository.findById(d.getSectionIds().get(0)).map(BookSection::getNumber).orElse("x") : "x";
            String code;
            do {
                code = "q-" + section + "-" + UUID.randomUUID().toString().substring(0, 6);
            } while (questionRepository.findByCode(code).isPresent());
            q.setCode(code);
        }
        q.setCategory(topic);
        q.setQuestionType(d.getType());
        if (d.getDifficulty() != null) {
            q.setDifficulty(d.getDifficulty());
        } else if (existing == null) {
            q.setDifficulty(1);
        }
        if (Question.TYPE_TRUE_FALSE.equals(d.getType())) {
            q.setShuffleOptions(false);
        } else if (d.getShuffleOptions() != null) {
            q.setShuffleOptions(d.getShuffleOptions());
        } else if (existing == null) {
            q.setShuffleOptions(true);
        }
        q.setStatus(d.getStatus());
        if (d.getActive() != null) {
            q.setActive(d.getActive());
        } else if (existing == null) {
            q.setActive(true);
        }
        q.setMediaAsset(blank(d.getMedia()) ? null : mediaService.require(d.getMedia()));
        if (d.getSourceRef() != null) {
            q.setSourceRef(blank(d.getSourceRef()) ? null : d.getSourceRef());
        } else if (q.getSourceRef() == null && !sections.isEmpty()) {
            q.setSourceRef("book:" + sections.iterator().next().getNumber());
        }
        if (q.getTranslations() == null) {
            q.setTranslations(new LinkedHashSet<>());
        }
        if (q.getSections() == null) {
            q.setSections(new LinkedHashSet<>());
        }
        q.getSections().clear();
        q.getSections().addAll(sections);
        translations.applyMap(q, TranslationDescriptors.QUESTIONS, ContentDrafts.byLanguage(fields("question", d.getText())), importMode);
        translations.requireSource(q, "question " + q.getCode());
        q = questionRepository.save(q);

        syncOptions(q, d.getOptions(), importMode);
        syncExplanation(q, d.getExplanation(), importMode);
        return q;
    }

    private void syncOptions(Question q, List<OptionDraft> drafts, boolean importMode) {
        List<Option> current = q.getId() == null ? new ArrayList<>()
                : new ArrayList<>(optionRepository.findByQuestionIdAndDeletedAtIsNullOrderByPosition(q.getId()));
        Map<Long, Option> byId = current.stream().collect(Collectors.toMap(Option::getId, o -> o));
        List<Option> targets = new ArrayList<>();
        Set<Long> used = new HashSet<>();
        // With option ids (admin edits) match by id; without any ids (importer, or a fresh admin payload) by position.
        boolean anyIds = drafts.stream().anyMatch(x -> x.getId() != null);
        for (int i = 0; i < drafts.size(); i++) {
            OptionDraft od = drafts.get(i);
            Option o = anyIds ? (od.getId() != null ? byId.get(od.getId()) : null)
                    : (i < current.size() ? current.get(i) : null);
            if (o != null) {
                used.add(o.getId());
            }
            targets.add(o);
        }
        // 1. retire options that are no longer used (soft delete keeps attempt history)
        int tmp = -1;
        for (Option o : current) {
            if (!used.contains(o.getId())) {
                o.setDeletedAt(Instant.now());
                o.setPosition(-(int) (o.getId() % 1_000_000) - 1_000_000);
            } else {
                o.setPosition(tmp--);
            }
        }
        optionRepository.saveAll(current);
        optionRepository.flush();
        // 2. final positions
        for (int i = 0; i < drafts.size(); i++) {
            OptionDraft od = drafts.get(i);
            Option o = targets.get(i);
            if (o == null) {
                o = Option.builder().question(q).translations(new LinkedHashSet<>()).build();
            }
            o.setPosition(i + 1);
            o.setIsCorrect(Boolean.TRUE.equals(od.getCorrect()));
            o.setMediaAsset(blank(od.getMedia()) ? null : mediaService.require(od.getMedia()));
            Map<String, String> text = ContentDrafts.optionText(od);
            if (o.getMediaAsset() != null && blank(ContentDrafts.am(text))
                    && (o.findTranslation("am").isEmpty() || (text != null && text.containsKey("am")))) {
                translations.setSource(o, TranslationDescriptors.OPTIONS, "text", Option.PICTURE_ONLY);
                if (text != null) {
                    text = new LinkedHashMap<>(text);
                    text.remove("am");
                }
            }
            translations.applyMap(o, TranslationDescriptors.OPTIONS, ContentDrafts.byLanguage(fields("text", text)), importMode);
            optionRepository.save(o);
        }
        optionRepository.flush();
    }

    private void syncExplanation(Question q, Map<String, String> text, boolean importMode) {
        if (text == null) {
            return;
        }
        Explanation e = explanationRepository.findByQuestionIdAndDeletedAtIsNull(q.getId()).orElse(null);
        boolean empty = text.values().stream().allMatch(ContentDrafts::blank);
        if (empty) {
            if (e != null) {
                explanationRepository.delete(e);
            }
            return;
        }
        if (e == null) {
            e = Explanation.builder().question(q).translations(new LinkedHashSet<>()).build();
        }
        translations.applyMap(e, TranslationDescriptors.EXPLANATIONS, ContentDrafts.byLanguage(fields("text", text)), importMode);
        translations.requireSource(e, "explanation of " + q.getCode());
        explanationRepository.save(e);
    }

    /** Status transition draft → in_review → published (any backwards move allowed). */
    @Transactional
    public Question setStatus(Question q, String status) {
        if (!QuestionRules.STATUSES.contains(status)) {
            throw ContentValidationException.of(q.getCode(), List.of("status must be draft, in_review or published"));
        }
        if (Question.STATUS_PUBLISHED.equals(status)) {
            QuestionDraft d = QuestionDraft.builder().status(status).build();
            upsertQuestion(d, q, false); // re-validates the whole question as published
            return q;
        }
        q.setStatus(status);
        return questionRepository.save(q);
    }

    // ------------------------------------------------------------------ traffic signs

    @Transactional
    public TrafficSignCategory upsertSignCategory(SignCategoryDraft d, TrafficSignCategory existing, boolean importMode) {
        List<String> errors = new ArrayList<>();
        if (existing == null) {
            if (blank(d.getCode())) {
                errors.add("code is required");
            } else if (signCategoryRepository.findByCode(d.getCode()).isPresent()) {
                errors.add("sign category '" + d.getCode() + "' already exists");
            }
            if (blank(ContentDrafts.am(d.getName()))) {
                errors.add("name.am is required");
            }
        }
        if (!blank(d.getMedia()) && !mediaExists(d.getMedia())) {
            errors.add("media '" + d.getMedia() + "' does not exist");
        }
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(d.getCode(), errors);
        }
        TrafficSignCategory c = existing != null ? existing
                : TrafficSignCategory.builder().jurisdiction(settings.defaultJurisdiction()).code(d.getCode()).build();
        if (!blank(d.getCode())) {
            c.setCode(d.getCode());
        }
        if (d.getSort() != null) {
            c.setSortOrder(d.getSort());
        }
        if (d.getMedia() != null) {
            c.setMediaAsset(blank(d.getMedia()) ? null : mediaService.require(d.getMedia()));
        }
        if (d.getActive() != null) {
            c.setIsActive(d.getActive());
        }
        translations.applyMap(c, TranslationDescriptors.TRAFFIC_SIGN_CATEGORIES,
                ContentDrafts.byLanguage(fields("name", d.getName(), "description", d.getDescription())), importMode);
        translations.requireSource(c, "sign category " + c.getCode());
        return signCategoryRepository.save(c);
    }

    @Transactional
    public TrafficSign upsertSign(SignDraft d, TrafficSign existing, boolean importMode) {
        List<String> errors = new ArrayList<>();
        if (existing == null) {
            if (blank(d.getCode())) {
                errors.add("code is required");
            } else if (signRepository.findByCode(d.getCode()).isPresent()) {
                errors.add("sign '" + d.getCode() + "' already exists");
            }
            if (blank(ContentDrafts.am(d.getDescription())) && blank(ContentDrafts.am(d.getName()))) {
                errors.add("name.am or description.am is required");
            }
            if (blank(d.getMedia())) {
                errors.add("media is required");
            }
        }
        TrafficSignCategory cat = null;
        if (d.getCategoryId() != null || !blank(d.getCategory())) {
            cat = d.getCategoryId() != null ? signCategoryRepository.findById(d.getCategoryId()).orElse(null)
                    : signCategoryRepository.findByCode(d.getCategory()).orElse(null);
            if (cat == null) {
                errors.add("sign category '" + (d.getCategoryId() != null ? d.getCategoryId() : d.getCategory()) + "' does not exist");
            }
        } else if (existing == null) {
            errors.add("category is required");
        }
        BookSection section = null;
        if (d.getSectionId() != null || !blank(d.getSection())) {
            section = d.getSectionId() != null ? sectionRepository.findById(d.getSectionId()).orElse(null)
                    : sectionRepository.findByNumber(d.getSection()).orElse(null);
            if (section == null) {
                errors.add("section '" + (d.getSectionId() != null ? d.getSectionId() : d.getSection()) + "' does not exist");
            }
        }
        if (!blank(d.getMedia()) && !mediaExists(d.getMedia())) {
            errors.add("media '" + d.getMedia() + "' does not exist");
        }
        if (!errors.isEmpty()) {
            throw ContentValidationException.of(d.getCode(), errors);
        }
        TrafficSign s = existing != null ? existing : TrafficSign.builder().code(d.getCode()).build();
        if (!blank(d.getCode())) {
            s.setCode(d.getCode());
        }
        if (cat != null) {
            s.setCategory(cat);
        }
        if (section != null) {
            s.setSection(section);
        }
        if (d.getMedia() != null) {
            s.setMediaAsset(blank(d.getMedia()) ? null : mediaService.require(d.getMedia()));
        }
        if (d.getSort() != null) {
            s.setSortOrder(d.getSort());
        }
        if (d.getActive() != null) {
            s.setIsActive(d.getActive());
            if (d.getActive()) {
                s.setApproval(null); // only an admin or an import can switch a sign on: that approves it
            }
        }
        translations.applyMap(s, TranslationDescriptors.TRAFFIC_SIGNS,
                ContentDrafts.byLanguage(fields("name", d.getName(), "description", d.getDescription())), importMode);
        translations.requireSource(s, "sign " + s.getCode());
        return signRepository.save(s);
    }

    // ------------------------------------------------------------------ helpers

    public boolean mediaExists(String key) {
        return mediaService.find(key).isPresent();
    }

    private Set<LicenceCategory> resolveLicenceCategories(List<Long> ids, List<String> codes, List<String> errors) {
        if (ids == null && codes == null) {
            return null;
        }
        Set<LicenceCategory> out = new LinkedHashSet<>();
        Long jid = settings.defaultJurisdiction().getId();
        if (ids != null) {
            for (Long id : ids) {
                licenceCategoryRepository.findById(id).ifPresentOrElse(out::add,
                        () -> errors.add("licence category " + id + " does not exist"));
            }
        }
        if (codes != null) {
            for (String code : codes) {
                licenceCategoryRepository.findByJurisdictionIdAndCode(jid, code).ifPresentOrElse(out::add,
                        () -> errors.add("licence category '" + code + "' does not exist"));
            }
        }
        return out;
    }

    private Set<BookSection> resolveSections(List<Long> ids, List<String> numbers, List<String> errors, List<String> warnings) {
        if (ids == null && numbers == null) {
            return null;
        }
        Set<BookSection> out = new LinkedHashSet<>();
        if (ids != null) {
            for (Long id : ids) {
                sectionRepository.findById(id).ifPresentOrElse(out::add, () -> errors.add("section " + id + " does not exist"));
            }
        }
        if (numbers != null) {
            for (String n : numbers) {
                Optional<BookSection> s = sectionRepository.findByNumber(n);
                if (s.isPresent()) {
                    out.add(s.get());
                } else if (warnings != null) {
                    warnings.add("section '" + n + "' not imported yet; link skipped");
                } else {
                    errors.add("section '" + n + "' does not exist");
                }
            }
        }
        return out;
    }

    private static Map<String, Map<String, String>> fields(Object... kv) {
        Map<String, Map<String, String>> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) {
            @SuppressWarnings("unchecked")
            Map<String, String> v = (Map<String, String>) kv[i + 1];
            if (v != null) {
                m.put((String) kv[i], v);
            }
        }
        return m;
    }

    private static Map<String, String> sourceMap(Map<String, String> m) {
        return m;
    }

    /** Flush pending writes (importer, between phases). */
    public void flush() {
        entityManager.flush();
    }
}
