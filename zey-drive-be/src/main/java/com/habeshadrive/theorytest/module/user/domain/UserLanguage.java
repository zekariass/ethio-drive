package com.habeshadrive.theorytest.module.user.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_languages",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_jurisdiction_language", columnNames = {"user_id", "jurisdiction_id", "language_id"})
    },
    indexes = {
        @Index(name = "idx_user_languages_user", columnList = "user_id"),
        @Index(name = "idx_user_languages_jurisdiction", columnList = "jurisdiction_id"),
        @Index(name = "idx_user_languages_language", columnList = "language_id"),
        @Index(name = "idx_user_languages_user_jurisdiction", columnList = "user_id, jurisdiction_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserLanguage {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "language_id", nullable = false)
    private Language language;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;
}
