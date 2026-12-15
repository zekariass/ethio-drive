package com.habeshadrive.theorytest.module.user.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users", indexes = {
    @Index(name = "idx_users_email", columnList = "email"),
    @Index(name = "idx_users_deleted_at", columnList = "deleted_at"),
    @Index(name = "idx_users_role", columnList = "role"),
    @Index(name = "idx_users_auth_provider_provider_id", columnList = "auth_provider, provider_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {
    
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    
    @Column(name = "full_name")
    private String fullName;
    
    @Column
    private String email;
    
    private String password;
    
    @Column(name = "auth_provider", nullable = false, length = 20)
    @Builder.Default
    private String authProvider = "email";
    
    @Column(name = "provider_id")
    private String providerId;

    @Column(name = "phone_number", length = 15)
    private String phoneNumber;
    
    @Column(name = "is_guest", nullable = false)
    @Builder.Default
    private Boolean isGuest = false;
    
    @Column(nullable = false, length = 20)
    @Builder.Default
    private String role = "student";
    
    @Column(name = "email_verified", nullable = false)
    @Builder.Default
    private Boolean emailVerified = false;
    
    @Column(name = "deleted_at")
    private Instant deletedAt;
    
    /** Set when an admin deactivated the account: it keeps its data but cannot sign in. */
    @Column(name = "deactivated_at")
    private Instant deactivatedAt;
    
    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public boolean isDeactivated() {
        return deactivatedAt != null;
    }
}
