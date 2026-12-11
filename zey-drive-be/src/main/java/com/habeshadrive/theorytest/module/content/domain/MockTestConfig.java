package com.habeshadrive.theorytest.module.content.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Type;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/** Mock-test configuration per licence category (CONTRACT §3, §5). All values admin-editable. */
@Entity
@Table(name = "mock_test_configs",
        uniqueConstraints = @UniqueConstraint(name = "uk_jurisdiction_licence_category",
                columnNames = {"jurisdiction_id", "licence_category_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MockTestConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "licence_category_id", nullable = false)
    private LicenceCategory licenceCategory;

    @Column(name = "total_questions", nullable = false)
    @Builder.Default
    private Integer totalQuestions = 50;

    @Column(name = "duration_minutes", nullable = false)
    @Builder.Default
    private Integer durationMinutes = 60;

    @Column(name = "pass_mark", nullable = false)
    @Builder.Default
    private Integer passMark = 37;

    /** {"<level-1 topic id>": weight}; empty = weight by eligible question count. */
    @Type(JsonBinaryType.class)
    @Column(name = "topic_weights", nullable = false, columnDefinition = "jsonb")
    @Builder.Default
    private Map<String, Integer> topicWeights = new HashMap<>();

    @Column(name = "avoid_recent_sessions", nullable = false)
    @Builder.Default
    private Integer avoidRecentSessions = 2;

    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Pass percentage derived from passMark / totalQuestions (rounded up). */
    public int getPassPercentage() {
        if (totalQuestions == null || totalQuestions == 0 || passMark == null) {
            return 0;
        }
        return (int) Math.ceil(passMark * 100.0 / totalQuestions);
    }
}
