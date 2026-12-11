package com.habeshadrive.theorytest.module.content.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/** A published offline content pack: one row per (version, lang). CONTRACT §4. */
@Entity
@Table(name = "content_releases",
        uniqueConstraints = @UniqueConstraint(name = "uq_content_releases_version_lang", columnNames = {"version", "lang"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContentRelease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Integer version;

    @Column(nullable = false, length = 10)
    private String lang;

    @Column(name = "published_at", nullable = false)
    private Instant publishedAt;

    @Column(name = "published_by")
    private UUID publishedBy;

    @Column(nullable = false, length = 64)
    private String sha256;

    @Column(name = "size_bytes", nullable = false)
    private Long sizeBytes;

    @Column(name = "storage_key", nullable = false, length = 500)
    private String storageKey;

    @Column(columnDefinition = "TEXT")
    private String notes;

    /** Media referenced by the pack: [{key, sha256, size}] (served by the manifest). */
    @org.hibernate.annotations.Type(io.hypersistence.utils.hibernate.type.json.JsonBinaryType.class)
    @Column(name = "media", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private java.util.List<java.util.Map<String, Object>> media = new java.util.ArrayList<>();

    @Column(name = "min_app_version", length = 20)
    private String minAppVersion;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
