package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.Translatable;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Type;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Question v2 (CONTRACT §2/§3). The question text lives in {@link QuestionTranslation}. */
@Entity
@Table(name = "questions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Question implements Translatable<QuestionTranslation> {

    public static final String TYPE_SINGLE_CHOICE = "SINGLE_CHOICE";
    public static final String TYPE_TRUE_FALSE = "TRUE_FALSE";
    public static final String STATUS_DRAFT = "draft";
    public static final String STATUS_IN_REVIEW = "in_review";
    public static final String STATUS_PUBLISHED = "published";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Stable unique code, e.g. q-1.1.1-001. Generated when not supplied. */
    @Column(nullable = false, unique = true, length = 100)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "question_type", nullable = false, length = 20)
    @Builder.Default
    private String questionType = TYPE_SINGLE_CHOICE;

    @Column(nullable = false)
    @Builder.Default
    private Integer difficulty = 1;

    @Column(name = "shuffle_options", nullable = false)
    @Builder.Default
    private Boolean shuffleOptions = true;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = STATUS_DRAFT;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_asset_id")
    private MediaAsset mediaAsset;

    @Column(name = "source_ref")
    private String sourceRef;

    @Column(name = "author_id")
    private UUID authorId;

    @Column(name = "reviewer_id")
    private UUID reviewerId;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @Builder.Default
    private Set<QuestionTranslation> translations = new LinkedHashSet<>();

    /** Book sections this question is based on (at least one for imported content). */
    @ManyToMany
    @JoinTable(name = "question_sections",
            joinColumns = @JoinColumn(name = "question_id"),
            inverseJoinColumns = @JoinColumn(name = "book_section_id"))
    @BatchSize(size = 50)
    @Builder.Default
    private Set<BookSection> sections = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void ensureCode() {
        if (code == null || code.isBlank()) {
            code = "q-" + UUID.randomUUID().toString().substring(0, 12);
        }
    }
}
