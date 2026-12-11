package com.habeshadrive.theorytest.module.learning.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/** A bookmarked book section (sync BOOKMARK_SET). */
@Entity
@Table(name = "section_bookmarks",
        uniqueConstraints = @UniqueConstraint(name = "uq_section_bookmarks_user_section", columnNames = {"user_id", "book_section_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SectionBookmark {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "book_section_id", nullable = false)
    private Long bookSectionId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
