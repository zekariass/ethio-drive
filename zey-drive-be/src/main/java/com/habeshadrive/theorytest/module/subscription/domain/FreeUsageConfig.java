package com.habeshadrive.theorytest.module.subscription.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "free_usage_configs", uniqueConstraints = {
        @UniqueConstraint(name = "unique_jurisdiction_free_config", columnNames = "jurisdiction_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FreeUsageConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;

    @Column(name = "free_days", nullable = false)
    @Builder.Default
    private Integer freeDays = 0;

    @Column(name = "free_questions", nullable = false)
    @Builder.Default
    private Integer freeQuestions = 25;

    @Column(name = "free_mock_tests", nullable = false)
    @Builder.Default
    private Integer freeMockTests = 0;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
