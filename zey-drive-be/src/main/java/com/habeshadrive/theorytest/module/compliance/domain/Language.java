package com.habeshadrive.theorytest.module.compliance.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * A language of the app. {@code am} is the source language; names are shown in their own
 * script ({@link #nativeName}), never as flags.
 */
@Entity
@Table(name = "languages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Language {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 10)
    private String code;

    /** English name, e.g. "Amharic". */
    @Column(nullable = false)
    private String name;

    /** Name in its own script, e.g. "አማርኛ". */
    @Column(name = "native_name", nullable = false)
    private String nativeName;

    @Column(name = "is_source", nullable = false)
    @Builder.Default
    private Boolean isSource = false;

    @Column(name = "is_ui_enabled", nullable = false)
    @Builder.Default
    private Boolean isUiEnabled = false;

    @Column(name = "is_content_enabled", nullable = false)
    @Builder.Default
    private Boolean isContentEnabled = false;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
