package com.habeshadrive.theorytest.module.support.dto;

import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Requests and responses of the issue list. */
public final class IssueDtos {

    private IssueDtos() {
    }

    /** "Report a problem" on the website or in the app. */
    public record SubmitIssueRequest(
            @NotNull IssueCategory category,
            @NotBlank @Size(max = 4000) String description,
            IssueSource source,
            Long questionId,
            @Size(max = 255) String contact,
            @Size(max = 300) String page,
            @Size(max = 20) String appVersion,
            @Size(max = 20) String platform,
            @Size(max = 5) String language) {
    }

    /** The number the reporter can quote. */
    public record SubmittedIssue(Long id) {
    }

    /** An issue a staff member logs in the back office. */
    public record CreateIssueRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 4000) String description,
            @NotNull IssueCategory category,
            @NotNull IssueSeverity severity,
            Long questionId,
            UUID assigneeId) {
    }

    /** Only the fields that are set change. {@code assigneeId} "" takes the assignee off. */
    public record UpdateIssueRequest(
            @Size(max = 200) String title,
            @Size(max = 4000) String description,
            IssueCategory category,
            IssueSeverity severity,
            IssueStatus status,
            String assigneeId) {
    }

    public record AddNoteRequest(@NotBlank @Size(max = 4000) String body) {
    }

    /** A person on an issue. Phone and email are filled for admins and co-owners only. */
    public record Person(UUID id, String name, String role, String phone, String email) {
    }

    public record IssueRow(
            Long id, String title, IssueCategory category, IssueSeverity severity, IssueStatus status,
            IssueSource source, Person reporter, Person assignee, Instant createdAt, Instant updatedAt) {
    }

    public record Note(Long id, boolean change, String body, String author, Instant createdAt) {
    }

    /** A picture on an issue; its bytes come from {@code /admin/issues/{issueId}/images/{id}}. */
    public record Picture(Long id, int width, int height, int sizeBytes, String uploadedBy, Instant createdAt,
                          boolean canDelete) {
    }

    /** One issue with its history, and what the person asking may do with it. */
    public record IssueDetail(
            IssueRow issue, String description, String contact, Long questionId, String questionText,
            String page, String appVersion, String platform, String language,
            String resolvedBy, Instant resolvedAt, List<Note> notes,
            List<Picture> images, int hiddenImages,
            boolean canAssign, boolean canEdit, boolean canChangeStatus) {
    }

    /** What one staff member logged and works on. {@code resolved}: issues they resolved or closed. */
    public record StaffCount(UUID id, String name, String role, long logged, long loggedOpen, long assignedOpen, long resolved) {
    }

    public record Stats(
            long total,
            Map<IssueStatus, Long> byStatus,
            Map<IssueSeverity, Map<IssueStatus, Long>> bySeverity,
            Map<IssueCategory, Map<IssueStatus, Long>> byCategory,
            Map<IssueSource, Map<IssueStatus, Long>> bySource,
            List<StaffCount> staff) {
    }
}
