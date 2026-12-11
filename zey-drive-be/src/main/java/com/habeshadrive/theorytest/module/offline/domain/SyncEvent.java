package com.habeshadrive.theorytest.module.offline.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** An offline event pushed by a device; {@code clientEventId} makes ingestion idempotent (CONTRACT §7). */
@Entity
@Table(name = "sync_events")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncEvent {

    public static final String STATUS_ACCEPTED = "accepted";
    public static final String STATUS_REJECTED = "rejected";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_event_id", nullable = false, unique = true)
    private UUID clientEventId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "device_id")
    private Device device;

    /** PRACTICE_ATTEMPT | MOCK_TEST_COMPLETED | READING_PROGRESS | FLAG_SET | BOOKMARK_SET */
    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    @Type(JsonBinaryType.class)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> payload;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    @Column(name = "received_at", nullable = false)
    @Builder.Default
    private Instant receivedAt = Instant.now();

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = STATUS_ACCEPTED;

    @Column(name = "reject_reason", length = 100)
    private String rejectReason;
}
