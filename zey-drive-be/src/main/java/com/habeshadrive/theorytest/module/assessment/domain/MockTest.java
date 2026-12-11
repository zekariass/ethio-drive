package com.habeshadrive.theorytest.module.assessment.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "mock_tests", indexes = {
    @Index(name = "idx_mock_tests_user", columnList = "user_id"),
    @Index(name = "idx_mock_tests_jurisdiction", columnList = "jurisdiction_id"),
    @Index(name = "idx_mock_tests_licence_category", columnList = "licence_category_id"),
    @Index(name = "idx_mock_tests_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MockTest {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "licence_category_id", nullable = false)
    private LicenceCategory licenceCategory;
    
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "not_started";
    
    @Column(name = "total_questions", nullable = false)
    private Integer totalQuestions;
    
    @Column(name = "questions_answered", nullable = false)
    @Builder.Default
    private Integer questionsAnswered = 0;
    
    @Column(name = "correct_answers", nullable = false)
    @Builder.Default
    private Integer correctAnswers = 0;
    
    @Column(name = "total_score")
    private Integer totalScore;
    
    @Column(name = "passing_score", nullable = false)
    private Integer passingScore;
    
    @Column(nullable = false)
    @Builder.Default
    private Boolean passed = false;
    
    @Column(name = "total_time_seconds")
    private Integer totalTimeSeconds;
    
    @Column(name = "allocated_time_seconds", nullable = false)
    private Integer allocatedTimeSeconds;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "config_id")
    private com.habeshadrive.theorytest.module.content.domain.MockTestConfig config;

    /** Drawn question ids in order (CONTRACT §5 step 5). */
    @org.hibernate.annotations.Type(io.hypersistence.utils.hibernate.type.json.JsonBinaryType.class)
    @Column(name = "question_ids", columnDefinition = "jsonb")
    private java.util.List<Long> questionIds;

    /** {"questionId": [optionId, ...]} display order of options per question. */
    @org.hibernate.annotations.Type(io.hypersistence.utils.hibernate.type.json.JsonBinaryType.class)
    @Column(name = "option_order", columnDefinition = "jsonb")
    private java.util.Map<String, java.util.List<Long>> optionOrder;

    /** Offline MOCK_TEST_COMPLETED event id (idempotency). */
    @Column(name = "client_event_id", unique = true)
    private UUID clientEventId;

    @Column(name = "device_id")
    private Long deviceId;

    @Column(name = "expires_at")
    private Instant expiresAt;
    
    @Column(name = "started_at")
    private Instant startedAt;
    
    @Column(name = "completed_at")
    private Instant completedAt;
    
    @Column(name = "abandoned_at")
    private Instant abandonedAt;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
