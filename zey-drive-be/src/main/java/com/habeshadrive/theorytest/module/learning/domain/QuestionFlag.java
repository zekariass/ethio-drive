package com.habeshadrive.theorytest.module.learning.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "question_flags", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_question_flag", columnNames = {"user_id", "question_id"})
    },
    indexes = {
        @Index(name = "idx_question_flags_user", columnList = "user_id"),
        @Index(name = "idx_question_flags_question", columnList = "question_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QuestionFlag {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @Column(name = "question_id", nullable = false)
    private Long questionId;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}