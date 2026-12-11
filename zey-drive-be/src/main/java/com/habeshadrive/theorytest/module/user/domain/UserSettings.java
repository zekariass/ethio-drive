package com.habeshadrive.theorytest.module.user.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_settings", 
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_setting_name", columnNames = {"user_id", "setting_name"})
    },
    indexes = {
        @Index(name = "idx_user_settings_user", columnList = "user_id")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserSettings {
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "user_id", nullable = false)
    private UUID userId;
    
    @Column(name = "setting_name", nullable = false, length = 100)
    private String settingName;
    
    @Column(name = "setting_value", nullable = false, length = 500)
    private String settingValue;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
