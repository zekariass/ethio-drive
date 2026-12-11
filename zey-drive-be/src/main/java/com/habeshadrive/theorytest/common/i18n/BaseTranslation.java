package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.compliance.domain.Language;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

/**
 * Common columns of every {@code <entity>_translations} table (CONTRACT §3).
 * Status: draft | machine | reviewed | published. {@code sourceHash} is the sha256 of the
 * Amharic source text the row was translated from (used to detect stale translations).
 */
@MappedSuperclass
@Getter
@Setter
public abstract class BaseTranslation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "language_id", nullable = false)
    private Language language;

    @Column(nullable = false, length = 20)
    private String status = TranslationStatus.PUBLISHED;

    @Column(name = "source_hash", length = 64)
    private String sourceHash;

    @Column(name = "translated_by")
    private UUID translatedBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Language code of this row, e.g. "am". */
    public String getLanguageCode() {
        return language != null ? language.getCode() : null;
    }
}
