package com.habeshadrive.theorytest.module.content.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** One back-office content write: who, what, when, and whether an admin still has to check it (V9). */
@Entity
@Table(name = "content_changes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContentChange {

    public static final String QUESTION = "question";
    public static final String SECTION = "section";
    public static final String SIGN = "sign";
    public static final String TOPIC = "topic";
    public static final String BOOK = "book";
    public static final String SIGN_CATEGORY = "sign_category";
    public static final String MEDIA = "media";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entity_type", nullable = false, length = 30)
    private String entityType;

    @Column(name = "entity_id")
    private Long entityId;

    @Column(name = "entity_label", length = 200)
    private String entityLabel;

    /** create, update, deactivate, submit, approve, return, unpublish, upload, replace. */
    @Column(name = "action", nullable = false, length = 30)
    private String action;

    @Column(name = "summary", length = 1000)
    private String summary;

    @Column(name = "changed_by")
    private UUID changedBy;

    @Column(name = "changed_by_role", length = 20)
    private String changedByRole;

    @Column(name = "changed_at", nullable = false)
    @Builder.Default
    private Instant changedAt = Instant.now();

    @Column(name = "needs_review", nullable = false)
    @Builder.Default
    private Boolean needsReview = false;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;
}
