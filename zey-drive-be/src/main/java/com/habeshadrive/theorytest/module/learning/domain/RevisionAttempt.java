package com.habeshadrive.theorytest.module.learning.domain;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.Option;
import com.habeshadrive.theorytest.module.content.domain.Question;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "revision_attempts", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_question_session", 
            columnNames = {"user_id", "question_id", "session_id"})
    },
    indexes = {
        @Index(name = "idx_revision_attempts_session", columnList = "session_id"),
        @Index(name = "idx_revision_attempts_user_question", columnList = "user_id, question_id"),
        @Index(name = "idx_revision_attempts_licence_category", columnList = "licence_category_id"),
        @Index(name = "idx_revision_attempts_user_question_licence", columnList = "user_id, question_id, licence_category_id"),
        @Index(name = "idx_revision_attempts_session_licence", columnList = "session_id, licence_category_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RevisionAttempt {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    @JsonIgnoreProperties({"attempts"})
    private RevisionSession session;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "licence_category_id")
    @JsonIgnoreProperties({"questions", "rounds", "sessions"})
    private LicenceCategory licenceCategory;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id", nullable = false)
    @JsonIgnoreProperties({"options", "category", "licenceCategories"})
    private Question question;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "selected_option_id", nullable = false)
    @JsonIgnoreProperties({"question"})
    private Option selectedOption;
    
    @Column(name = "is_correct", nullable = false)
    private Boolean isCorrect;
    
    @Column(name = "time_taken_seconds", nullable = false)
    private Integer timeTakenSeconds;
    
    @Column(name = "points_awarded", nullable = false)
    private Integer pointsAwarded;
    
    @Column(name = "viewed_explanation", nullable = false)
    @Builder.Default
    private Boolean viewedExplanation = false;
    
    @Column(name = "viewed_tip", nullable = false)
    @Builder.Default
    private Boolean viewedTip = false;
    
    @Column(name = "base_points", nullable = false)
    private Integer basePoints;
    
    @Column(name = "bonus_points", nullable = false)
    @Builder.Default
    private Integer bonusPoints = 0;
    
    @Column(name = "penalty_points", nullable = false)
    @Builder.Default
    private Integer penaltyPoints = 0;
    
    /** Offline PRACTICE_ATTEMPT event id (idempotency). */
    @Column(name = "client_event_id", unique = true)
    private UUID clientEventId;

    @Column(name = "device_id")
    private Long deviceId;

    @Column(name = "occurred_at")
    private Instant occurredAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
