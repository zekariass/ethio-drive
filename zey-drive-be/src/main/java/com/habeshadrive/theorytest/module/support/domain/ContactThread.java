package com.habeshadrive.theorytest.module.support.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "contact_threads",
        indexes = {
                @Index(name = "idx_contact_threads_user", columnList = "user_id"),
                @Index(name = "idx_contact_threads_guest_email", columnList = "guest_email"),
                @Index(name = "idx_contact_threads_status", columnList = "status"),
                @Index(name = "idx_contact_threads_reference", columnList = "reference", unique = true),
                @Index(name = "idx_contact_threads_created_at", columnList = "created_at")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContactThread {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "guest_email", length = 255)
    private String guestEmail;

    @Column(name = "guest_name", length = 255)
    private String guestName;

    @Column(nullable = false, unique = true, length = 8)
    private String reference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ContactMessageStatus status = ContactMessageStatus.NEW;

    @Column(nullable = false)
    private String subject;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    public void generateReference() {
        if (this.reference == null) {
            this.reference = String.format("%08d", (this.id != null ? this.id : 0) + 10000000);
        }
    }
}
