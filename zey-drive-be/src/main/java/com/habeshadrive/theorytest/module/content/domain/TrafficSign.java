package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.common.dto.AssetDto;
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
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** A traffic sign. Name and description live in {@link TrafficSignTranslation}. */
@Entity
@Table(name = "traffic_signs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TrafficSign implements Translatable<TrafficSignTranslation> {

    public static final String APPROVAL_WAITING = "waiting";
    public static final String APPROVAL_RETURNED = "returned";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    private TrafficSignCategory category;

    @Column(nullable = false, unique = true, length = 100)
    private String code;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_asset_id")
    private MediaAsset mediaAsset;

    /** Book section that explains this sign. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "book_section_id")
    private BookSection section;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    /** A new sign from a co-owner: waiting or returned, and never active meanwhile. Null: nothing to approve. */
    @Column(length = 20)
    private String approval;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @OneToMany(mappedBy = "trafficSign", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 50)
    @Builder.Default
    private Set<TrafficSignTranslation> translations = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void ensureCode() {
        if (code == null || code.isBlank()) {
            code = "sign-" + UUID.randomUUID().toString().substring(0, 8);
        }
    }
}
