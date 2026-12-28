package com.habeshadrive.theorytest.module.support.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

/** A problem somebody logged: staff in the back office, or a learner on the website or in the app. */
@Entity
@Table(name = "report_issues")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Issue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "issue_type", nullable = false, length = 30)
    private IssueCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Builder.Default
    private IssueSeverity severity = IssueSeverity.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private IssueStatus status = IssueStatus.NEW;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private IssueSource source;

    /** Null when a visitor who was not signed in sent it. */
    @Column(name = "user_id")
    private UUID reporterId;

    /** The reporter's role when they logged it, so later role changes don't move old issues between groups. */
    @Column(name = "reporter_role", length = 20)
    private String reporterRole;

    @Column(name = "assignee_id")
    private UUID assigneeId;

    /** A phone number or email the reporter typed, to follow up with them. */
    private String contact;

    @Column(name = "question_id")
    private Long questionId;

    /** Where the reporter was: a website path or an app screen. */
    @Column(length = 300)
    private String page;

    @Column(name = "app_version", length = 20)
    private String appVersion;

    @Column(length = 20)
    private String platform;

    @Column(length = 5)
    private String language;

    @Column(name = "resolved_by")
    private UUID resolvedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
