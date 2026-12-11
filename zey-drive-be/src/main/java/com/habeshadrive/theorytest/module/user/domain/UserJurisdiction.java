package com.habeshadrive.theorytest.module.user.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_jurisdictions", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_jurisdiction", columnNames = {"user_id", "jurisdiction_id"})
    },
    indexes = {
        @Index(name = "idx_user_jurisdictions_user_active", columnList = "user_id, is_active"),
        @Index(name = "idx_user_jurisdictions_jurisdiction", columnList = "jurisdiction_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserJurisdiction {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = false;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
