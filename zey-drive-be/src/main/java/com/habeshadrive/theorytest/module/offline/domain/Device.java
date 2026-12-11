package com.habeshadrive.theorytest.module.offline.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** A user's device, upserted on every lease call (CONTRACT §6). */
@Entity
@Table(name = "devices",
        uniqueConstraints = @UniqueConstraint(name = "uq_devices_user_device", columnNames = {"user_id", "device_uuid"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Device {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "device_uuid", nullable = false)
    private UUID deviceUuid;

    /** android | ios | web */
    @Column(length = 20)
    private String platform;

    private String model;

    @Column(name = "app_version", length = 50)
    private String appVersion;

    @Column(name = "first_seen", nullable = false)
    @Builder.Default
    private Instant firstSeen = Instant.now();

    @Column(name = "last_seen", nullable = false)
    @Builder.Default
    private Instant lastSeen = Instant.now();

    @Column(name = "revoked_at")
    private Instant revokedAt;

    /** DEVICE_LIMIT | ADMIN (V4) */
    @Column(name = "revoked_reason", length = 50)
    private String revokedReason;
}
