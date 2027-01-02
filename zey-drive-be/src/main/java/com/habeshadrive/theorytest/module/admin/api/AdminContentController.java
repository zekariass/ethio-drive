package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.*;
import com.habeshadrive.theorytest.module.admin.service.AdminContentService;
import com.habeshadrive.theorytest.module.admin.service.AdminQuestionContentService;
import com.habeshadrive.theorytest.module.admin.service.ContentReviewService;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.*;
import com.habeshadrive.theorytest.module.contentpack.importer.ContentImportService;
import com.habeshadrive.theorytest.module.contentpack.importer.ImportReport;
import com.habeshadrive.theorytest.module.contentpack.service.PackBuilder;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Map;

/**
 * Content admin for W-2 (CONTRACT §3.1). All writes run the same rules as the importer; violations come back as
 * 400 {@code CONTENT_VALIDATION} with {@code details: [{file, code, reason}]}. DELETE = deactivate.
 *
 * <p>Who does what: ADMIN does everything. DATA_ENTRY writes questions (draft → in_review; an admin publishes),
 * edits the wording and pictures of existing book sections and signs (logged for an admin to check) and uploads new
 * pictures. CO_OWNER also adds new signs, hidden until an admin approves them. Topics, books, sign categories,
 * creating or switching off sections, switching signs on or off, free access, replacing
 * pictures, deleting or switching off a question, settings, releases and import are ADMIN only (here and in the
 * services' guards).
 */
@RestController
@RequestMapping("/api/v1/admin/content")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Content", description = "Topics, book, questions, signs, media, coverage, releases, import")
@PreAuthorize("hasAnyRole('ADMIN','DATA_ENTRY')")
public class AdminContentController {

    private final AdminContentService content;
    private final AdminQuestionContentService questions;
    private final ContentImportService importService;
    private final PackBuilder packBuilder;
    private final ContentReviewService review;

    // ---------------------------------------------------------------- topics

    @GetMapping("/topics")
    @Operation(summary = "Topic tree (level 1 with children), all languages")
    public ApiResponse<List<TopicAdmin>> topics() {
        return ApiResponse.success(content.topics());
    }

    @GetMapping("/topics/{id}")
    public ApiResponse<TopicAdmin> topic(@PathVariable Long id) {
        return ApiResponse.success(content.topic(id));
    }

    @PostMapping("/topics")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<TopicAdmin>> createTopic(@RequestBody TopicDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.createTopic(d)));
    }

    @PutMapping("/topics/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TopicAdmin> updateTopic(@PathVariable Long id, @RequestBody TopicDraft d) {
        return ApiResponse.success(content.updateTopic(id, d));
    }

    @DeleteMapping("/topics/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteTopic(@PathVariable Long id) {
        content.deactivateTopic(id);
        return ApiResponse.success(null, "Topic deactivated");
    }

    // ---------------------------------------------------------------- books and sections

    @GetMapping("/books")
    public ApiResponse<List<BookAdmin>> books() {
        return ApiResponse.success(content.books());
    }

    @GetMapping("/books/{id}")
    @Operation(summary = "Book with its section tree (titles only)")
    public ApiResponse<BookAdmin> book(@PathVariable Long id) {
        return ApiResponse.success(content.book(id));
    }

    @PostMapping("/books")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<BookAdmin>> createBook(@RequestBody BookDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.createBook(d)));
    }

    @PutMapping("/books/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<BookAdmin> updateBook(@PathVariable Long id, @RequestBody BookDraft d) {
        return ApiResponse.success(content.updateBook(id, d));
    }

    @DeleteMapping("/books/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteBook(@PathVariable Long id) {
        content.deactivateBook(id);
        return ApiResponse.success(null, "Book deactivated");
    }

    @GetMapping("/sections/{id}")
    @Operation(summary = "Section with title/bodyMd in every language")
    public ApiResponse<SectionAdmin> section(@PathVariable Long id) {
        return ApiResponse.success(content.section(id));
    }

    @PostMapping("/sections")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SectionAdmin>> createSection(@RequestBody SectionDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.createSection(d)));
    }

    @PutMapping("/sections/{id}")
    public ApiResponse<SectionAdmin> updateSection(@PathVariable Long id, @RequestBody SectionDraft d) {
        return ApiResponse.success(content.updateSection(id, d));
    }

    @DeleteMapping("/sections/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSection(@PathVariable Long id) {
        content.deactivateSection(id);
        return ApiResponse.success(null, "Section deactivated");
    }

    @PostMapping("/markdown/validate")
    @Operation(summary = "Check markdown against the §2 dialect; returns errors, teaser, media keys")
    public ApiResponse<MarkdownCheck> validateMarkdown(@RequestBody MarkdownRequest r) {
        return ApiResponse.success(content.checkMarkdown(r.md()));
    }

    // ---------------------------------------------------------------- questions

    @GetMapping("/questions")
    @Operation(summary = "Question list. topicId includes child topics; q searches code and am/any question text")
    public ApiResponse<PageResponse<QuestionListItem>> questions(
            @RequestParam(required = false) Long topicId, @RequestParam(required = false) Long sectionId,
            @RequestParam(required = false) String status, @RequestParam(required = false) String type,
            @RequestParam(required = false) Boolean active, @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(PageResponse.from(questions.list(topicId, sectionId, status, type, active, q, page, size)));
    }

    @GetMapping("/questions/{id}")
    public ApiResponse<QuestionAdmin> question(@PathVariable Long id) {
        return ApiResponse.success(questions.get(id));
    }

    @PostMapping("/questions")
    public ResponseEntity<ApiResponse<QuestionAdmin>> createQuestion(@RequestBody QuestionDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(questions.create(d)));
    }

    @PutMapping("/questions/{id}")
    public ApiResponse<QuestionAdmin> updateQuestion(@PathVariable Long id, @RequestBody QuestionDraft d) {
        return ApiResponse.success(questions.update(id, d));
    }

    @PutMapping("/questions/{id}/status")
    @Operation(summary = "draft → in_review → published (publishing re-validates; backwards moves allowed). "
            + "Content staff: draft ↔ in_review only. Optional note is kept in the change log.")
    public ApiResponse<QuestionAdmin> questionStatus(@PathVariable Long id, @RequestBody StatusRequest r) {
        return ApiResponse.success(questions.setStatus(id, r.status(), r.note()));
    }

    @DeleteMapping("/questions/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteQuestion(@PathVariable Long id) {
        questions.deactivate(id);
        return ApiResponse.success(null, "Question deactivated");
    }

    // ---------------------------------------------------------------- traffic signs

    @GetMapping("/traffic-sign-categories")
    public ApiResponse<List<SignCategoryAdmin>> signCategories() {
        return ApiResponse.success(content.signCategories());
    }

    @PostMapping("/traffic-sign-categories")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SignCategoryAdmin>> createSignCategory(@RequestBody SignCategoryDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.createSignCategory(d)));
    }

    @PutMapping("/traffic-sign-categories/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SignCategoryAdmin> updateSignCategory(@PathVariable Long id, @RequestBody SignCategoryDraft d) {
        return ApiResponse.success(content.updateSignCategory(id, d));
    }

    @DeleteMapping("/traffic-sign-categories/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSignCategory(@PathVariable Long id) {
        content.deactivateSignCategory(id);
        return ApiResponse.success(null, "Sign category deactivated");
    }

    @GetMapping("/traffic-signs")
    public ApiResponse<List<SignAdmin>> signs(@RequestParam(required = false) Long categoryId,
                                              @RequestParam(required = false) Long sectionId) {
        return ApiResponse.success(content.signs(categoryId, sectionId));
    }

    @GetMapping("/traffic-signs/{id}")
    public ApiResponse<SignAdmin> sign(@PathVariable Long id) {
        return ApiResponse.success(content.sign(id));
    }

    @PostMapping("/traffic-signs")
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
    @Operation(summary = "Add a sign. From a co-owner it stays hidden until an admin approves it")
    public ResponseEntity<ApiResponse<SignAdmin>> createSign(@RequestBody SignDraft d) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.createSign(d)));
    }

    @PutMapping("/traffic-signs/{id}")
    public ApiResponse<SignAdmin> updateSign(@PathVariable Long id, @RequestBody SignDraft d) {
        return ApiResponse.success(content.updateSign(id, d));
    }

    @PutMapping("/traffic-signs/{id}/approval")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approve a co-owner's new sign, or send it back with a note")
    public ApiResponse<SignAdmin> decideSign(@PathVariable Long id, @RequestBody SignApprovalRequest r) {
        return ApiResponse.success(content.decideSign(id, r));
    }

    @DeleteMapping("/traffic-signs/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSign(@PathVariable Long id) {
        content.deactivateSign(id);
        return ApiResponse.success(null, "Traffic sign deactivated");
    }

    // ---------------------------------------------------------------- media, settings

    @PostMapping(value = "/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload or replace a media file under a key (e.g. signs/1.1.1/7.png)")
    public ResponseEntity<ApiResponse<MediaAdmin>> uploadMedia(@RequestParam("file") MultipartFile file,
                                                               @RequestParam(value = "key", required = false) String key) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(content.uploadMedia(key, file)));
    }

    @GetMapping("/media")
    public ApiResponse<List<MediaAdmin>> media(@RequestParam(required = false) String prefix) {
        return ApiResponse.success(content.media(prefix));
    }

    @GetMapping("/settings")
    public ApiResponse<SettingsRequest> settings() {
        return ApiResponse.success(content.settings());
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SettingsRequest> updateSettings(@RequestBody SettingsRequest r) {
        return ApiResponse.success(content.updateSettings(r));
    }

    // ---------------------------------------------------------------- coverage, releases, import

    @GetMapping("/coverage")
    @Operation(summary = "Questions per section vs target (red/amber/green)")
    public ApiResponse<CoverageReport> coverage(@RequestParam(required = false) Long bookId) {
        return ApiResponse.success(content.coverage(bookId));
    }

    @GetMapping("/releases")
    public ApiResponse<List<ReleaseAdmin>> releases() {
        return ApiResponse.success(questions.releases());
    }

    @PostMapping("/releases")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Publish a content release: one gzip pack per content language (am always)")
    public ResponseEntity<ApiResponse<List<ReleaseAdmin>>> publish(@RequestBody(required = false) ReleaseRequest r) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(release(r)));
    }

    private List<ReleaseAdmin> release(ReleaseRequest r) {
        List<ReleaseAdmin> out = questions.publish(r == null ? null : r.notes());
        review.record("release", null, out.isEmpty() ? null : "v" + out.get(0).version(), "release",
                r == null ? null : r.notes());
        return out;
    }

    @GetMapping("/releases/preview")
    @Operation(summary = "The pack JSON that the next release would contain (not stored)")
    public ApiResponse<Map<String, Object>> preview(@RequestParam(defaultValue = "am") String lang) {
        return ApiResponse.success(packBuilder.build(lang, 0).pack());
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Import a zipped content folder (§2). 200 with ok=false and errors when invalid; nothing written. "
            + "Items changed in the back office are listed in backofficeEdits; a real import then needs "
            + "backofficeEdits=keep (skip them) or replace (overwrite them), else nothing is written")
    public ApiResponse<ImportReport> importZip(@RequestParam("file") MultipartFile file,
                                               @RequestParam(defaultValue = "false") boolean dryRun,
                                               @RequestParam(defaultValue = "ask") String backofficeEdits) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("file (zip) is required");
        }
        ImportReport.EditsMode mode;
        try {
            mode = ImportReport.EditsMode.parse(backofficeEdits);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException(e.getMessage());
        }
        try (InputStream in = file.getInputStream()) {
            ImportReport report = importService.importZip(in, dryRun, mode, file.getOriginalFilename());
            return ApiResponse.success(report, report.isOk() ? (dryRun ? "Valid (dry run)" : "Imported") : "Invalid content");
        } catch (IOException e) {
            throw new BadRequestException("Could not read the zip: " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------- review queue and change log

    @GetMapping("/review/summary")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "What waits for an admin: questions in review and staff edits to check")
    public ApiResponse<ReviewSummary> reviewSummary() {
        return ApiResponse.success(review.summary());
    }

    @GetMapping("/review/changes")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Change log, newest first. pending=true: staff edits to sections and signs not yet checked")
    public ApiResponse<PageResponse<ContentChangeView>> changes(@RequestParam(defaultValue = "false") boolean pending,
                                                               @RequestParam(required = false) String entityType,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(review.changes(pending, entityType, page, size));
    }

    @PostMapping("/review/changes/checked")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Mark staff edits as checked")
    public ApiResponse<Map<String, Integer>> markChecked(@RequestBody ChangeIdsRequest r) {
        return ApiResponse.success(Map.of("checked", review.markChecked(r == null ? null : r.ids())));
    }

    @GetMapping("/review/history")
    @Operation(summary = "Last 20 changes of one item (entityType: question, section, sign, topic, book, sign_category, media)")
    public ApiResponse<List<ContentChangeView>> history(@RequestParam String entityType, @RequestParam Long entityId) {
        return ApiResponse.success(review.history(entityType, entityId));
    }
}
