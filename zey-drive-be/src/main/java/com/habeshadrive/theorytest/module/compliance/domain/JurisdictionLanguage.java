package com.habeshadrive.theorytest.module.compliance.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "jurisdiction_languages",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_jurisdiction_language", columnNames = {"jurisdiction_id", "language_id"})
    },
    indexes = {
        @Index(name = "idx_jurisdiction_languages_jurisdiction", columnList = "jurisdiction_id"),
        @Index(name = "idx_jurisdiction_languages_language", columnList = "language_id"),
        @Index(name = "idx_jurisdiction_languages_primary", columnList = "jurisdiction_id, is_primary"),
        @Index(name = "idx_jurisdiction_languages_active", columnList = "jurisdiction_id, is_active")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JurisdictionLanguage {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "language_id", nullable = false)
    private Language language;
    
    @Column(name = "is_primary", nullable = false)
    @Builder.Default
    private Boolean isPrimary = false;
    
    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "is_public", nullable = false)
    @Builder.Default
    private Boolean isPublic = false;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;
}
