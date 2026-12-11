package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.Translatable;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;

/**
 * A topic (two-level tree). A question is free when its topic, or the topic's parent, is free.
 * Text (name, description) lives in {@link CategoryTranslation}.
 */
@Entity
@Table(name = "categories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Category implements Translatable<CategoryTranslation> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;

    @Column(nullable = false, unique = true, length = 100)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Category parentCategory;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    @Column(name = "is_free", nullable = false)
    @Builder.Default
    private Boolean isFree = false;

    /** lucide icon name */
    @Column(length = 100)
    private String icon;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @OneToMany(mappedBy = "category", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @Builder.Default
    private Set<CategoryTranslation> translations = new LinkedHashSet<>();

    /** Licence categories this topic is limited to; empty = all. */
    @ManyToMany
    @JoinTable(name = "category_licence_categories",
            joinColumns = @JoinColumn(name = "category_id"),
            inverseJoinColumns = @JoinColumn(name = "licence_category_id"))
    @BatchSize(size = 50)
    @Builder.Default
    private Set<LicenceCategory> licenceCategories = new LinkedHashSet<>();

    /** Book sections this topic covers. */
    @ManyToMany
    @JoinTable(name = "category_sections",
            joinColumns = @JoinColumn(name = "category_id"),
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

    /** Free when this topic or its parent is free (CONTRACT §3). */
    public boolean isEffectivelyFree() {
        if (Boolean.TRUE.equals(isFree)) {
            return true;
        }
        return parentCategory != null && Boolean.TRUE.equals(parentCategory.getIsFree());
    }

    @PrePersist
    void ensureCode() {
        if (code == null || code.isBlank()) {
            code = "topic-" + UUID.randomUUID().toString().substring(0, 8);
        }
    }
}
