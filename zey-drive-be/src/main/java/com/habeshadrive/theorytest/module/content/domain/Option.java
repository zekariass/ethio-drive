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

/** Answer option. Text lives in {@link OptionTranslation}. */
@Entity
@Table(name = "options",
        uniqueConstraints = @UniqueConstraint(name = "uk_question_position", columnNames = {"question_id", "position"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Option implements Translatable<OptionTranslation> {

    /** Stored as the Amharic text of an option that is only a picture (the column may not be empty). Never shown. */
    public static final String PICTURE_ONLY = "—";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "is_correct", nullable = false)
    private Boolean isCorrect;

    @Column(nullable = false)
    private Integer position;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "media_asset_id")
    private MediaAsset mediaAsset;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @OneToMany(mappedBy = "option", cascade = CascadeType.ALL, orphanRemoval = true)
    @BatchSize(size = 100)
    @Builder.Default
    private Set<OptionTranslation> translations = new LinkedHashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** The text to show for this option: empty instead of {@link #PICTURE_ONLY} when it has a picture. */
    public String shownText(String stored) {
        return mediaAsset != null && isPictureOnly(stored) ? "" : stored;
    }

    public static boolean isPictureOnly(String text) {
        return text != null && PICTURE_ONLY.equals(text.trim());
    }
}
