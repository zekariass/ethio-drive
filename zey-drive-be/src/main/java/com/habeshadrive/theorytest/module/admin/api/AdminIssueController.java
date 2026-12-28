package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.AddNoteRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.CreateIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueDetail;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueRow;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Person;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Stats;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.UpdateIssueRequest;
import com.habeshadrive.theorytest.module.support.service.IssuePictures;
import com.habeshadrive.theorytest.module.support.service.IssueService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/** The issue list, for all staff. What each role may change is decided in {@link IssueService}. */
@RestController
@RequestMapping("/api/v1/admin/issues")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Issues", description = "Issue logging and follow-up")
@PreAuthorize("hasAnyRole('ADMIN','CO_OWNER','DATA_ENTRY')")
public class AdminIssueController {

    private final IssueService issueService;

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<IssueRow>>> list(
            @RequestParam(required = false) List<IssueStatus> status,
            @RequestParam(required = false) IssueSeverity severity,
            @RequestParam(required = false) IssueCategory category,
            @RequestParam(required = false) IssueSource source,
            @RequestParam(required = false) UUID reporterId,
            @RequestParam(required = false) UUID assigneeId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        var filter = new IssueService.Filter(status, severity, category, source, reporterId, assigneeId, q, from);
        return ok(issueService.list(CurrentUser.idOrNull(), filter, page, size));
    }

    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<Stats>> stats(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from) {
        return ok(issueService.stats(CurrentUser.idOrNull(), from));
    }

    @GetMapping("/staff")
    public ResponseEntity<ApiResponse<List<Person>>> staff() {
        return ok(issueService.staffList(CurrentUser.idOrNull()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<IssueDetail>> get(@PathVariable Long id) {
        return ok(issueService.get(CurrentUser.idOrNull(), id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<IssueDetail>> create(@Valid @RequestBody CreateIssueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issueService.create(CurrentUser.idOrNull(), request)));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<IssueDetail>> update(@PathVariable Long id, @Valid @RequestBody UpdateIssueRequest request) {
        return ok(issueService.update(CurrentUser.idOrNull(), id, request));
    }

    @PostMapping("/{id}/notes")
    public ResponseEntity<ApiResponse<IssueDetail>> addNote(@PathVariable Long id, @Valid @RequestBody AddNoteRequest request) {
        return ok(issueService.addNote(CurrentUser.idOrNull(), id, request));
    }

    @PostMapping(value = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<IssueDetail>> addPictures(@PathVariable Long id,
                                                                @RequestPart("images") List<MultipartFile> images) {
        return ok(issueService.addPictures(CurrentUser.idOrNull(), id, IssuePictures.read(images)));
    }

    @GetMapping("/{id}/images/{imageId}")
    public ResponseEntity<byte[]> picture(@PathVariable Long id, @PathVariable Long imageId) {
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .body(issueService.pictureBytes(CurrentUser.idOrNull(), id, imageId));
    }

    @DeleteMapping("/{id}/images/{imageId}")
    public ResponseEntity<ApiResponse<IssueDetail>> removePicture(@PathVariable Long id, @PathVariable Long imageId) {
        return ok(issueService.removePicture(CurrentUser.idOrNull(), id, imageId));
    }

    private static <T> ResponseEntity<ApiResponse<T>> ok(T data) {
        return ResponseEntity.ok(ApiResponse.success(data));
    }
}
