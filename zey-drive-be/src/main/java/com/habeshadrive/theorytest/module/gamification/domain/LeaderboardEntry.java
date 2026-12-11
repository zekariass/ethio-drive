package com.habeshadrive.theorytest.module.gamification.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "leaderboard_entries", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_jurisdiction_period", 
            columnNames = {"user_id", "jurisdiction_id", "period_type"})
    },
    indexes = {
        @Index(name = "idx_leaderboard_user", columnList = "user_id"),
        @Index(name = "idx_leaderboard_jurisdiction_period", columnList = "jurisdiction_id, period_type"),
        @Index(name = "idx_leaderboard_points", columnList = "total_points DESC")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LeaderboardEntry {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @Column(name = "period_type", nullable = false, length = 20)
    private String periodType;
    
    @Column(name = "total_points", nullable = false)
    @Builder.Default
    private Integer totalPoints = 0;
    
    @Column(name = "questions_answered", nullable = false)
    @Builder.Default
    private Integer questionsAnswered = 0;
    
    @Column(name = "correct_answers", nullable = false)
    @Builder.Default
    private Integer correctAnswers = 0;
    
    @Column(name = "avg_time_seconds")
    private Double avgTimeSeconds;
    
    @Column(name = "help_used_count", nullable = false)
    @Builder.Default
    private Integer helpUsedCount = 0;
    
    @Column(nullable = false)
    @Builder.Default
    private Integer rank = 0;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
