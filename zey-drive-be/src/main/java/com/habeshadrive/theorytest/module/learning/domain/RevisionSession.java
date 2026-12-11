package com.habeshadrive.theorytest.module.learning.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.habeshadrive.theorytest.module.content.domain.Category;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.Question;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "revision_sessions", indexes = {
    @Index(name = "idx_revision_sessions_user", columnList = "user_id"),
    @Index(name = "idx_revision_sessions_user_category_licence_complete", 
            columnList = "user_id, category_id, licence_category_id, is_complete"),
    @Index(name = "idx_revision_sessions_licence_category", columnList = "licence_category_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RevisionSession {
    
    @Id
    private UUID id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    @JsonIgnoreProperties({"questions", "jurisdiction"})
    private Category category;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "licence_category_id")
    @JsonIgnoreProperties({"questions", "rounds", "sessions"})
    private LicenceCategory licenceCategory;
    
    @OneToMany(mappedBy = "session", fetch = FetchType.LAZY)
    @JsonIgnore
    private List<RevisionAttempt> attempts;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "last_question_attempted_id")
    @JsonIgnoreProperties({"options", "category", "licenceCategories"})
    private Question lastQuestionAttempted;
    
    @Column(name = "is_complete", nullable = false)
    @Builder.Default
    private Boolean isComplete = false;
    
    @Column(name = "interrupted", nullable = false)
    @Builder.Default
    private Boolean interrupted = false;
    
    @Column(name = "reset_at")
    private Instant resetAt;
    
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
