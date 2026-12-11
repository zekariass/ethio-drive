package com.habeshadrive.theorytest.module.compliance.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Type;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "jurisdictions", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_country_region", columnNames = {"country_id", "region_code"})
    },
    indexes = {
        @Index(name = "idx_jurisdictions_code", columnList = "code", unique = true),
        @Index(name = "idx_jurisdictions_country_region", columnList = "country_id, region_code"),
        @Index(name = "idx_jurisdictions_active", columnList = "active"),
        @Index(name = "idx_jurisdictions_deleted_at", columnList = "deleted_at")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Jurisdiction {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "country_id", nullable = false)
    private Country country;
    
    @Column(name = "region_code", length = 10)
    private String regionCode;
    
    @Column(nullable = false, unique = true, length = 20)
    private String code;
    
    @Column(nullable = false)
    private String name;
    
    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;
    
    @Column(name = "deleted_at")
    private Instant deletedAt;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
