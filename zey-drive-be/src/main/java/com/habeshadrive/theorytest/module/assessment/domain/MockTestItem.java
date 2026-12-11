package com.habeshadrive.theorytest.module.assessment.domain;

import com.habeshadrive.theorytest.module.content.domain.Option;
import com.habeshadrive.theorytest.module.content.domain.Question;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "mock_test_items", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_test_question_order", 
            columnNames = {"mock_test_id", "question_order"})
    },
    indexes = {
        @Index(name = "idx_mock_test_items_test", columnList = "mock_test_id"),
        @Index(name = "idx_mock_test_items_question", columnList = "question_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MockTestItem {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mock_test_id", nullable = false)
    private MockTest mockTest;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;
    
    @Column(name = "question_order", nullable = false)
    private Integer questionOrder;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "selected_option_id")
    private Option selectedOption;
    
    // Alias for questionOrder
    public Integer getOrder() {
        return questionOrder;
    }
    
    @Column(name = "is_correct")
    private Boolean isCorrect;
    
    @Column(name = "time_taken_seconds")
    private Integer timeTakenSeconds;
    
    @Column(name = "answered_at")
    private Instant answeredAt;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
