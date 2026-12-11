package com.habeshadrive.theorytest.module.subscription.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_free_usage", uniqueConstraints = {
        @UniqueConstraint(name = "unique_user_jurisdiction_free_usage", columnNames = {"user_id", "jurisdiction_id"})
}, indexes = {
        @Index(name = "idx_user_free_usage_user", columnList = "user_id"),
        @Index(name = "idx_user_free_usage_jurisdiction", columnList = "jurisdiction_id"),
        @Index(name = "idx_user_free_usage_user_jurisdiction", columnList = "user_id, jurisdiction_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserFreeUsage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;

    @Column(name = "free_days", nullable = false)
    @Builder.Default
    private Integer freeDays = 0;

    @Column(name = "days_used", nullable = false)
    @Builder.Default
    private Integer daysUsed = 0;

    @Column(name = "free_questions", nullable = false)
    @Builder.Default
    private Integer freeQuestions = 25;

    @Column(name = "questions_answered", nullable = false)
    @Builder.Default
    private Integer questionsAnswered = 0;

    @Column(name = "free_mock_tests", nullable = false)
    @Builder.Default
    private Integer freeMockTests = 0;

    @Column(name = "mock_tests_taken", nullable = false)
    @Builder.Default
    private Integer mockTestsTaken = 0;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
