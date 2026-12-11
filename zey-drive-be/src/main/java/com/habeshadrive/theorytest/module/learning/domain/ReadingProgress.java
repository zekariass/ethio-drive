package com.habeshadrive.theorytest.module.learning.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Reading progress per user and book section (sync READING_PROGRESS). */
@Entity
@Table(name = "reading_progress",
        uniqueConstraints = @UniqueConstraint(name = "uq_reading_progress_user_section", columnNames = {"user_id", "book_section_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReadingProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "book_section_id", nullable = false)
    private Long bookSectionId;

    /** 0..1 */
    @Column(nullable = false, precision = 5, scale = 4)
    @Builder.Default
    private BigDecimal progress = BigDecimal.ZERO;

    @Column(nullable = false)
    @Builder.Default
    private Boolean completed = false;

    @Column(name = "updated_at", nullable = false)
    @Builder.Default
    private Instant updatedAt = Instant.now();
}
