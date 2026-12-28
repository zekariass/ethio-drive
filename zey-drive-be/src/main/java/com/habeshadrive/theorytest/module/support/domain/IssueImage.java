package com.habeshadrive.theorytest.module.support.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/** A picture attached to an issue. The file itself is in object storage, always as a JPEG. */
@Entity
@Table(name = "issue_images")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class IssueImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "issue_id", nullable = false)
    private Long issueId;

    @Column(name = "storage_key", nullable = false, length = 200)
    private String storageKey;

    @Column(name = "size_bytes", nullable = false)
    private int sizeBytes;

    @Column(nullable = false)
    private int width;

    @Column(nullable = false)
    private int height;

    /** Null for a visitor who is not signed in. */
    @Column(name = "uploaded_by")
    private UUID uploadedBy;

    @Column(name = "by_staff", nullable = false)
    private boolean byStaff;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
