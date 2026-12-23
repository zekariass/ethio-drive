package com.habeshadrive.theorytest.module.contentpack.importer;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.ContentChangeView;
import com.habeshadrive.theorytest.module.admin.service.ContentReviewService;
import com.habeshadrive.theorytest.module.content.domain.Category;
import com.habeshadrive.theorytest.module.content.domain.ContentChange;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.*;
import com.habeshadrive.theorytest.module.content.service.ContentValidationException.Issue;
import com.habeshadrive.theorytest.module.contentpack.importer.ContentFolderParser.Located;
import com.habeshadrive.theorytest.module.contentpack.importer.ContentFolderParser.Parsed;
import com.habeshadrive.theorytest.module.contentpack.importer.ImportReport.BackofficeEdit;
import com.habeshadrive.theorytest.module.contentpack.importer.ImportReport.EditsMode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Imports a zey-drive-content folder (CONTRACT §2): parse → validate everything against the folder and the database
 * → (unless dry run) upsert everything in one transaction, by code / number. Never deletes; use {@code active: false}.
 * On any validation error nothing is written and the report lists file + code + reason.
 *
 * <p>Back-office edits: an item whose current version was made in the back office (see
 * {@link ContentReviewService#backofficeVersions()}) would be overwritten by the file. The report lists such items;
 * a real import then needs a choice ({@link EditsMode}): keep them (skipped) or replace them. Without one it writes
 * nothing. Each import, and each edit it replaced, is written to the content change log.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ContentImportService {

    private final ContentWriter writer;
    private final ContentSettingsService settings;
    private final MediaService mediaService;
    private final CategoryRepository categoryRepository;
    private final BookRepository bookRepository;
    private final BookSectionRepository sectionRepository;
    private final QuestionRepository questionRepository;
    private final TrafficSignCategoryRepository signCategoryRepository;
    private final TrafficSignRepository signRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final MediaAssetRepository mediaAssetRepository;
    private final PlatformTransactionManager transactionManager;
    private final ContentReviewService review;

    public ImportReport importFolder(Path root, boolean dryRun) {
        return importFolder(root, dryRun, EditsMode.ASK, String.valueOf(root.getFileName()));
    }

    /** {@code source}: the folder or zip name, for the change log. */
    public ImportReport importFolder(Path root, boolean dryRun, EditsMode edits, String source) {
        Parsed p = ContentFolderParser.parse(root);
        ImportReport report = new ImportReport(dryRun);
        report.getErrors().addAll(p.errors);
        report.getWarnings().addAll(p.warnings);
        validate(p, report);
        report.count("licenceCategories", p.licenceCategories.size());
        report.count("topics", p.topics.size());
        report.count("books", p.books.size());
        report.count("sections", p.sections.size());
        report.count("questions", p.questions.size());
        report.count("signCategories", p.signCategories.size());
        report.count("signs", p.signs.size());
        report.count("media", p.media.size());
        Set<String> edited = findBackofficeEdits(p, report);
        if (!report.getErrors().isEmpty() || dryRun) {
            report.setOk(report.getErrors().isEmpty());
            return report;
        }
        if (!edited.isEmpty() && edits == EditsMode.ASK) {
            report.error(null, "backoffice-edits", edited.size() + " item(s) were changed in the back office and "
                    + "would be overwritten (see backofficeEdits). Nothing was written. Import again and choose: keep "
                    + "the back-office version (skip those items) or replace it with the files.");
            report.setOk(false);
            return report;
        }
        Set<String> skip = edits == EditsMode.KEEP ? edited : Set.of();
        Set<String> overwrite = edits == EditsMode.REPLACE ? edited : Set.of();
        try {
            new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
                write(p, report, skip, overwrite);
                review.recordImport(ContentChange.IMPORT, null, source, "import", importSummary(report, edits, edited));
            });
            report.setOk(true);
        } catch (ContentValidationException e) {
            e.getIssues().forEach(i -> report.getErrors().add(new Issue(report.currentFile, i.code(), i.reason())));
            report.setOk(false);
        } catch (RuntimeException e) {
            log.error("Content import failed", e);
            report.getErrors().add(new Issue(report.currentFile, null, e.getClass().getSimpleName() + ": " + e.getMessage()));
            report.setOk(false);
        }
        return report;
    }

    /** Admin upload: a zip of the content folder (the folder itself or its contents at the zip root). */
    public ImportReport importZip(InputStream zip, boolean dryRun) {
        return importZip(zip, dryRun, EditsMode.ASK, "upload.zip");
    }

    /** {@code source}: the uploaded file name, for the change log. */
    public ImportReport importZip(InputStream zip, boolean dryRun, EditsMode edits, String source) {
        Path tmp = null;
        try {
            tmp = Files.createTempDirectory("content-import-");
            int files = 0;
            try (ZipInputStream zis = new ZipInputStream(zip)) {
                ZipEntry e;
                while ((e = zis.getNextEntry()) != null) {
                    Path target = tmp.resolve(e.getName()).normalize();
                    if (!target.startsWith(tmp)) {
                        throw new BadRequestException("Invalid zip entry " + e.getName());
                    }
                    if (e.isDirectory()) {
                        Files.createDirectories(target);
                    } else {
                        Files.createDirectories(target.getParent());
                        Files.copy(zis, target);
                        if (++files > 20_000) {
                            throw new BadRequestException("Zip has too many files");
                        }
                    }
                }
            }
            return importFolder(findRoot(tmp), dryRun, edits, source);
        } catch (IOException e) {
            throw new BadRequestException("Could not read the zip: " + e.getMessage());
        } finally {
            deleteQuietly(tmp);
        }
    }

    private static Path findRoot(Path dir) throws IOException {
        if (isRoot(dir)) {
            return dir;
        }
        try (Stream<Path> s = Files.list(dir)) {
            for (Path child : s.filter(Files::isDirectory).toList()) {
                if (isRoot(child)) {
                    return child;
                }
            }
        }
        return dir;
    }

    private static boolean isRoot(Path d) {
        return Files.exists(d.resolve("topics.yaml")) || Files.exists(d.resolve("settings.yaml"))
                || Files.isDirectory(d.resolve("book")) || Files.isDirectory(d.resolve("questions"));
    }

    // ------------------------------------------------------------------ validation

    private void validate(Parsed p, ImportReport r) {
        Set<String> languages = writer.languageCodes();
        int maxOptions = settings.maxOptions();
        Object mo = p.settings.get("maxOptions");
        if (mo != null) {
            if (mo instanceof Number n && n.intValue() >= 2 && n.intValue() <= ContentSettingsService.HARD_MAX_OPTIONS) {
                maxOptions = n.intValue();
            } else {
                r.error("settings.yaml", null, "maxOptions must be a number between 2 and 5");
            }
        }
        for (String k : List.of("freeMockTests")) {
            if (p.settings.get(k) != null && !(p.settings.get(k) instanceof Number)) {
                r.error("settings.yaml", null, k + " must be a number");
            }
        }

        // media
        Set<String> mediaKeys = new HashSet<>(p.media.keySet());
        for (String key : p.media.keySet()) {
            if (!MediaService.validKey(key)) {
                r.error("media/" + key, null, "invalid file name (use letters, digits, . _ - and /)");
            } else if (MediaService.mimeFor(key) == null) {
                r.error("media/" + key, null, "unsupported media type (png, jpg, webp, gif, svg)");
            }
        }
        java.util.function.Predicate<String> mediaExists = k -> mediaKeys.contains(k) || mediaAssetRepository.findByKey(k).isPresent();

        // licence categories
        Set<String> lcCodes = new HashSet<>();
        Long jid = settings.defaultJurisdiction().getId();
        licenceCategoryRepository.findByJurisdictionId(jid).forEach(l -> lcCodes.add(l.getCode()));
        Set<String> seen = new HashSet<>();
        for (Located<LicenceCategoryDraft> l : p.licenceCategories) {
            LicenceCategoryDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                r.error(l.file(), null, "code is required");
                continue;
            }
            if (!seen.add(d.getCode())) {
                r.error(l.file(), d.getCode(), "duplicate code");
            }
            if (ContentDrafts.blank(ContentDrafts.am(d.getName()))) {
                r.error(l.file(), d.getCode(), "name.am is required");
            }
            langs(r, l.file(), d.getCode(), languages, d.getName(), d.getDescription());
            lcCodes.add(d.getCode());
        }
        long defaults = p.licenceCategories.stream().filter(l -> Boolean.TRUE.equals(l.draft().getIsDefault())).count();
        if (defaults > 1) {
            r.error("licence-categories.yaml", null, "only one licence category can be isDefault");
        }

        // books and sections
        Map<String, String> bookNumbers = new HashMap<>(); // number → code
        bookRepository.findAll().forEach(b -> bookNumbers.put(b.getNumber(), b.getCode()));
        Set<String> bookCodes = new HashSet<>();
        for (Located<BookDraft> l : p.books) {
            BookDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode()) || ContentDrafts.blank(d.getNumber())) {
                r.error(l.file(), d.getCode(), "code and number are required");
                continue;
            }
            if (!d.getNumber().matches("\\d+")) {
                r.error(l.file(), d.getCode(), "number must be digits, e.g. \"1\"");
            }
            if (!bookCodes.add(d.getCode())) {
                r.error(l.file(), d.getCode(), "duplicate book code");
            }
            String other = bookNumbers.get(d.getNumber());
            if (other != null && !other.equals(d.getCode()) && !bookCodes.contains(other)) {
                r.error(l.file(), d.getCode(), "number " + d.getNumber() + " is already used by book " + other);
            }
            bookNumbers.put(d.getNumber(), d.getCode());
            if (ContentDrafts.blank(ContentDrafts.am(d.getTitle()))) {
                r.error(l.file(), d.getCode(), "title.am is required");
            }
            lcs(r, l.file(), d.getCode(), lcCodes, d.getLicenceCategories());
            langs(r, l.file(), d.getCode(), languages, d.getTitle(), d.getDescription());
        }
        Set<String> sectionNumbers = new HashSet<>();
        sectionRepository.findAll().forEach(s -> sectionNumbers.add(s.getNumber()));
        Set<String> fileSections = new HashSet<>();
        for (Located<SectionDraft> l : p.sections) {
            if (!fileSections.add(l.draft().getNumber())) {
                r.error(l.file(), l.draft().getNumber(), "duplicate section number");
            }
        }
        sectionNumbers.addAll(fileSections);
        for (Located<SectionDraft> l : p.sections) {
            SectionDraft d = l.draft();
            String n = d.getNumber();
            if (!n.matches("\\d+(\\.\\d+)+")) {
                r.error(l.file(), n, "section number must look like 1.1 or 1.1.1");
                continue;
            }
            String bookNo = n.substring(0, n.indexOf('.'));
            if (!bookNumbers.containsKey(bookNo)) {
                r.error(l.file(), n, "no chapter with number " + bookNo);
            } else if (d.getBookCode() != null && !d.getBookCode().equals(bookNumbers.get(bookNo))) {
                r.error(l.file(), n, "section " + n + " is in the folder of " + d.getBookCode() + " but belongs to chapter " + bookNo);
            }
            String parent = ContentWriter.parentNumber(n);
            if (parent != null && !parent.equals(bookNo) && !sectionNumbers.contains(parent)) {
                r.error(l.file(), n, "parent section " + parent + " does not exist (create " + parent + ".md too)");
            }
            if (ContentDrafts.blank(ContentDrafts.am(d.getTitle()))) {
                r.error(l.file(), n, "title.am is required");
            }
            if (d.getTargetQuestions() != null && d.getTargetQuestions() < 0) {
                r.error(l.file(), n, "targetQuestions must be >= 0");
            }
            lcs(r, l.file(), n, lcCodes, d.getLicenceCategories());
            langs(r, l.file(), n, languages, d.getTitle(), d.getBodyMd());
            d.getBodyMd().forEach((lang, md) -> MarkdownDialect.validate(md, mediaExists)
                    .forEach(e -> r.error(l.file(), n, "body [" + lang + "] " + e)));
            if (ContentDrafts.blank(MarkdownDialect.firstParagraph(d.getBodyMd().get("am")))) {
                r.warn(l.file(), n, "no plain first paragraph: locked readers will see an empty teaser");
            }
        }

        // topics
        Map<String, Category> dbTopics = new HashMap<>();
        categoryRepository.findAll().forEach(c -> dbTopics.put(c.getCode(), c));
        Map<String, TopicDraft> fileTopics = new LinkedHashMap<>();
        for (Located<TopicDraft> l : p.topics) {
            TopicDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                r.error(l.file(), null, "topic code is required");
                continue;
            }
            if (fileTopics.put(d.getCode(), d) != null) {
                r.error(l.file(), d.getCode(), "duplicate topic code");
            }
        }
        for (Located<TopicDraft> l : p.topics) {
            TopicDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                continue;
            }
            if (ContentDrafts.blank(ContentDrafts.am(d.getName()))) {
                r.error(l.file(), d.getCode(), "name.am is required");
            }
            Category db = dbTopics.get(d.getCode());
            if (d.getParentCode() == null && db != null && db.getParentCategory() != null) {
                r.warn(l.file(), d.getCode(), "was a child of " + db.getParentCategory().getCode() + "; now level 1");
            }
            lcs(r, l.file(), d.getCode(), lcCodes, d.getLicenceCategories());
            langs(r, l.file(), d.getCode(), languages, d.getName(), d.getDescription());
            if (d.getSections() != null) {
                for (String s : d.getSections()) {
                    if (!sectionNumbers.contains(s)) {
                        r.warn(l.file(), d.getCode(), "section " + s + " not imported yet; it will be linked on a later import");
                    }
                }
            }
        }
        Set<String> topicCodes = new HashSet<>(dbTopics.keySet());
        topicCodes.addAll(fileTopics.keySet());

        // signs
        Set<String> signCats = new HashSet<>();
        signCategoryRepository.findAll().forEach(c -> signCats.add(c.getCode()));
        Set<String> seenCats = new HashSet<>();
        for (Located<SignCategoryDraft> l : p.signCategories) {
            SignCategoryDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                r.error(l.file(), null, "category code is required");
                continue;
            }
            if (!seenCats.add(d.getCode())) {
                r.error(l.file(), d.getCode(), "duplicate sign category code");
            }
            if (ContentDrafts.blank(ContentDrafts.am(d.getName()))) {
                r.error(l.file(), d.getCode(), "name.am is required");
            }
            if (!ContentDrafts.blank(d.getMedia()) && !mediaExists.test(d.getMedia())) {
                r.error(l.file(), d.getCode(), "media '" + d.getMedia() + "' does not exist");
            }
            langs(r, l.file(), d.getCode(), languages, d.getName(), d.getDescription());
            signCats.add(d.getCode());
        }
        Set<String> seenSigns = new HashSet<>();
        for (Located<SignDraft> l : p.signs) {
            SignDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                r.error(l.file(), null, "sign code is required");
                continue;
            }
            if (!seenSigns.add(d.getCode())) {
                r.error(l.file(), d.getCode(), "duplicate sign code");
            }
            if (ContentDrafts.blank(d.getCategory()) || !signCats.contains(d.getCategory())) {
                r.error(l.file(), d.getCode(), "category '" + d.getCategory() + "' does not exist");
            }
            if (ContentDrafts.blank(d.getMedia())) {
                r.error(l.file(), d.getCode(), "media is required");
            } else if (!mediaExists.test(d.getMedia())) {
                r.error(l.file(), d.getCode(), "media '" + d.getMedia() + "' does not exist");
            }
            if (!ContentDrafts.blank(d.getSection()) && !sectionNumbers.contains(d.getSection())) {
                r.error(l.file(), d.getCode(), "section " + d.getSection() + " does not exist");
            }
            if (ContentDrafts.blank(ContentDrafts.am(d.getName())) && ContentDrafts.blank(ContentDrafts.am(d.getDescription()))) {
                r.error(l.file(), d.getCode(), "name.am or description.am is required");
            }
            langs(r, l.file(), d.getCode(), languages, d.getName(), d.getDescription());
        }

        // questions
        Set<String> qCodes = new HashSet<>();
        for (Located<QuestionDraft> l : p.questions) {
            QuestionDraft d = l.draft();
            if (ContentDrafts.blank(d.getCode())) {
                r.error(l.file(), null, "question code is required");
                continue;
            }
            if (!qCodes.add(d.getCode())) {
                r.error(l.file(), d.getCode(), "duplicate question code");
            }
            if (d.getStatus() == null) {
                d.setStatus("draft");
            }
            List<String> missing = d.getSections() == null ? List.of()
                    : d.getSections().stream().filter(s -> !sectionNumbers.contains(s)).toList();
            boolean topicOk = !ContentDrafts.blank(d.getTopic()) && topicCodes.contains(d.getTopic());
            for (String e : QuestionRules.validate(d, maxOptions, true, topicOk, missing, mediaExists, languages)) {
                r.error(l.file(), d.getCode(), e);
            }
            String fileSection = l.file().replaceAll("^.*/", "").replaceAll("\\.ya?ml$", "");
            if (d.getSections() != null && !d.getSections().isEmpty() && !d.getSections().get(0).equals(fileSection)) {
                r.warn(l.file(), d.getCode(), "primary section " + d.getSections().get(0) + " differs from the file name");
            }
        }
    }

    private static void lcs(ImportReport r, String file, String code, Set<String> known, List<String> used) {
        if (used != null) {
            for (String c : used) {
                if (!known.contains(c)) {
                    r.error(file, code, "licence category '" + c + "' does not exist");
                }
            }
        }
    }

    @SafeVarargs
    private static void langs(ImportReport r, String file, String code, Set<String> known, Map<String, String>... maps) {
        for (Map<String, String> m : maps) {
            if (m != null) {
                for (String lang : m.keySet()) {
                    if (!known.contains(lang)) {
                        r.error(file, code, "unknown language '" + lang + "'");
                    }
                }
            }
        }
    }

    // ------------------------------------------------------------------ write

    /** {@code skip}: back-office edits to keep; {@code overwrite}: back-office edits to replace (keys of {@link #key}). */
    void write(Parsed p, ImportReport r, Set<String> skip, Set<String> overwrite) {
        List<Object[]> replacedItems = new ArrayList<>();
        r.currentFile = "settings.yaml";
        Map<String, String> keys = Map.of("maxOptions", ContentSettingsService.MAX_OPTIONS,
                "freeMockTests", ContentSettingsService.FREE_MOCK_TESTS);
        keys.forEach((k, name) -> {
            if (p.settings.get(k) != null) {
                settings.set(name, String.valueOf(p.settings.get(k)));
            }
        });
        if (p.settings.get("lease") instanceof Map<?, ?> lease) {
            if (lease.get("defaultDays") != null) {
                settings.set("lease.default_days", String.valueOf(lease.get("defaultDays")));
            }
            if (lease.get("lifetimeDays") != null) {
                settings.set("lease.lifetime_days", String.valueOf(lease.get("lifetimeDays")));
            }
        }
        if (p.settings.get("devices") instanceof Map<?, ?> dev && dev.get("defaultMax") != null) {
            settings.set("device.default_max", String.valueOf(dev.get("defaultMax")));
        }

        for (Map.Entry<String, Path> m : p.media.entrySet()) {
            r.currentFile = "media/" + m.getKey();
            String k = key(ContentChange.MEDIA, m.getKey());
            if (skip.contains(k)) {
                r.kept(ContentChange.MEDIA);
                continue;
            }
            if (overwrite.contains(k)) {
                replacedItems.add(new Object[]{ContentChange.MEDIA,
                        mediaAssetRepository.findByKey(m.getKey()).map(a -> a.getId()).orElse(null), m.getKey()});
            }
            try {
                mediaService.store(m.getKey(), Files.readAllBytes(m.getValue()));
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
        for (Located<LicenceCategoryDraft> l : p.licenceCategories) {
            r.currentFile = l.file();
            writer.upsertLicenceCategory(l.draft());
        }
        for (Located<BookDraft> l : p.books) {
            r.currentFile = l.file();
            var existing = bookRepository.findByCode(l.draft().getCode()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.BOOK, l.draft().getCode(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            r.created("books", existing == null);
            writer.upsertBook(l.draft(), existing, true);
        }
        writer.flush();
        List<Located<SectionDraft>> sections = new ArrayList<>(p.sections);
        sections.sort(Comparator.comparing((Located<SectionDraft> l) -> l.draft().getNumber().split("\\.").length)
                .thenComparing(l -> PublicContentService.numberKey(l.draft().getNumber())));
        for (Located<SectionDraft> l : sections) {
            r.currentFile = l.file();
            SectionDraft d = l.draft();
            var existing = sectionRepository.findByNumber(d.getNumber()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.SECTION, d.getNumber(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            r.created("sections", existing == null);
            writer.upsertSection(d, existing, true);
            writer.flush();
        }
        // level-1 topics first so children can reference them
        List<Located<TopicDraft>> topics = new ArrayList<>(p.topics);
        topics.sort(Comparator.comparing(l -> l.draft().getParentCode() == null ? 0 : 1));
        for (Located<TopicDraft> l : topics) {
            r.currentFile = l.file();
            TopicDraft d = l.draft();
            Category existing = categoryRepository.findByCode(d.getCode()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.TOPIC, d.getCode(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            r.created("topics", existing == null);
            List<String> warnings = new ArrayList<>();
            if (d.getParentCode() == null && existing != null && existing.getParentCategory() != null) {
                existing.setParentCategory(null);
            }
            if (d.getLicenceCategories() == null) {
                d.setLicenceCategories(List.of());
            }
            writer.upsertTopic(d, existing, warnings, true);
            writer.flush();
        }
        for (Located<SignCategoryDraft> l : p.signCategories) {
            r.currentFile = l.file();
            SignCategoryDraft d = l.draft();
            var existing = signCategoryRepository.findByCode(d.getCode()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.SIGN_CATEGORY, d.getCode(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            if (d.getMedia() == null && existing != null) {
                d.setMedia("");
            }
            writer.upsertSignCategory(d, existing, true);
        }
        writer.flush();
        for (Located<SignDraft> l : p.signs) {
            r.currentFile = l.file();
            SignDraft d = l.draft();
            var existing = signRepository.findByCode(d.getCode()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.SIGN, d.getCode(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            r.created("signs", existing == null);
            writer.upsertSign(d, existing, true);
        }
        writer.flush();
        for (Located<QuestionDraft> l : p.questions) {
            r.currentFile = l.file();
            QuestionDraft d = l.draft();
            var existing = questionRepository.findByCode(d.getCode()).orElse(null);
            if (!take(r, skip, overwrite, replacedItems, ContentChange.QUESTION, d.getCode(),
                    existing == null ? null : existing.getId())) {
                continue;
            }
            r.created("questions", existing == null);
            if (d.getMedia() == null) {
                d.setMedia("");
            }
            if (d.getExplanation() == null) {
                d.setExplanation(Map.of());
            }
            writer.upsertQuestion(d, existing, true);
            writer.flush();
        }
        r.currentFile = null;
        for (Object[] item : replacedItems) {
            review.recordImport((String) item[0], (Long) item[1], (String) item[2], ContentChange.ACTION_IMPORT_REPLACE,
                    "back-office version replaced by the file in a content import");
            r.replaced((String) item[0]);
        }
        log.info("Content import wrote {}; kept back-office edits {}; replaced {}", r.getCounts(), r.getKept(),
                r.getReplaced());
    }

    // ------------------------------------------------------------------ back-office edits

    private static String key(String type, String code) {
        return type + ":" + code;
    }

    /**
     * Whether to write an item: false for a back-office edit to keep (counted as kept). A back-office edit to
     * replace is remembered so that the change log can record it.
     */
    private static boolean take(ImportReport r, Set<String> skip, Set<String> overwrite, List<Object[]> replacedItems,
                                String type, String code, Long id) {
        String k = key(type, code);
        if (skip.contains(k)) {
            r.kept(type);
            return false;
        }
        if (overwrite.contains(k)) {
            replacedItems.add(new Object[]{type, id, code});
        }
        return true;
    }

    /** Lists the folder's items whose current version was made in the back office; returns their keys. */
    Set<String> findBackofficeEdits(Parsed p, ImportReport r) {
        Map<String, Map<String, ContentChangeView>> versions = review.backofficeVersions();
        Set<String> keys = new LinkedHashSet<>();
        if (versions.isEmpty()) {
            return keys;
        }
        check(versions, keys, r, ContentChange.BOOK, p.books, BookDraft::getCode);
        check(versions, keys, r, ContentChange.SECTION, p.sections, SectionDraft::getNumber);
        check(versions, keys, r, ContentChange.TOPIC, p.topics, TopicDraft::getCode);
        check(versions, keys, r, ContentChange.SIGN_CATEGORY, p.signCategories, SignCategoryDraft::getCode);
        check(versions, keys, r, ContentChange.SIGN, p.signs, SignDraft::getCode);
        check(versions, keys, r, ContentChange.QUESTION, p.questions, QuestionDraft::getCode);
        Map<String, ContentChangeView> media = versions.getOrDefault(ContentChange.MEDIA, Map.of());
        for (String mediaKey : p.media.keySet()) {
            ContentChangeView c = media.get(mediaKey);
            if (c != null && keys.add(key(ContentChange.MEDIA, mediaKey))) {
                r.backofficeEdit(edit(ContentChange.MEDIA, mediaKey, "media/" + mediaKey, c));
            }
        }
        return keys;
    }

    private static <T> void check(Map<String, Map<String, ContentChangeView>> versions, Set<String> keys, ImportReport r,
                                  String type, List<Located<T>> items, Function<T, String> code) {
        Map<String, ContentChangeView> ofType = versions.get(type);
        if (ofType == null) {
            return;
        }
        for (Located<T> l : items) {
            String c = code.apply(l.draft());
            ContentChangeView v = c == null ? null : ofType.get(c);
            if (v != null && keys.add(key(type, c))) {
                r.backofficeEdit(edit(type, c, l.file(), v));
            }
        }
    }

    private static BackofficeEdit edit(String type, String code, String file, ContentChangeView c) {
        return new BackofficeEdit(type, code, file, c.action(), c.changedAt(), c.changedBy(), c.changedByRole());
    }

    private static String importSummary(ImportReport r, EditsMode edits, Set<String> edited) {
        StringBuilder sb = new StringBuilder("found ").append(r.getCounts());
        if (!edited.isEmpty()) {
            sb.append("; back-office edits ").append(edits == EditsMode.KEEP ? "kept " + r.getKept() : "replaced " + r.getReplaced());
        }
        return sb.toString();
    }

    private static void deleteQuietly(Path dir) {
        if (dir == null) {
            return;
        }
        try (Stream<Path> s = Files.walk(dir)) {
            s.sorted(Comparator.reverseOrder()).forEach(f -> {
                try {
                    Files.deleteIfExists(f);
                } catch (IOException ignored) {
                    // temp dir; best effort
                }
            });
        } catch (IOException ignored) {
            // best effort
        }
    }

    static String summary(Collection<Issue> issues) {
        return issues.stream().map(Issue::toString).collect(Collectors.joining("\n"));
    }
}
