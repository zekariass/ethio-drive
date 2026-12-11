package com.habeshadrive.theorytest.module.system.domain;

import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "system_config", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_system_config_jurisdiction_name", columnNames = {"jurisdiction_id", "name"})
    },
    indexes = {
        @Index(name = "idx_system_config_jurisdiction", columnList = "jurisdiction_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SystemConfig {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jurisdiction_id", nullable = false)
    private Jurisdiction jurisdiction;
    
    @Column(name = "name", nullable = false)
    private String name;
    
    @Column(name = "value", nullable = false, columnDefinition = "TEXT")
    private String value;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    
    // Backward compatibility methods (deprecated)
    @Deprecated
    public String getConfigKey() {
        return this.name;
    }
    
    @Deprecated
    public String getConfigValue() {
        return this.value;
    }
    
    @Deprecated
    public void setConfigValue(String value) {
        this.value = value;
    }
}
