package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.i18n.Translatable;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * A book section at any depth (number "1.1.1"; parent derived from the number).
 * Title and Markdown body live in {@link BookSectionTranslation}.
 * Free when its own {@code isFree} is true, or (when null) its book is free.
 */
@Entity
@Table(name = "book_sections")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookSection implements Translatable<BookSectionTranslation> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "book_id", nullable = false)
    private Book book;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private BookSection parent;

    @Column(nullable = false, unique = true, length = 30)
    private String number;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    /** NULL = inherit from the book. */
    @Column(name = "is_free")
    private Boolean isFree;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    /** Coverage target override (NULL = computed from the body). */
    @Column(name = "target_questions")
    private Integer targetQuestions;

    @OneToMany(mappedBy = "bookSection", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @Builder.Default
    private Set<BookSectionTranslation> translations = new LinkedHashSet<>();

    /** Empty = available for every licence category. */
    @ManyToMany
    @JoinTable(name = "book_section_licence_categories",
            joinColumns = @JoinColumn(name = "book_section_id"),
            inverseJoinColumns = @JoinColumn(name = "licence_category_id"))
    @BatchSize(size = 50)
    @Builder.Default
    private Set<LicenceCategory> licenceCategories = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** CONTRACT §3: own is_free, or failing that the book's is_free. */
    public boolean isEffectivelyFree() {
        if (isFree != null) {
            return isFree;
        }
        return book != null && Boolean.TRUE.equals(book.getIsFree());
    }
}
