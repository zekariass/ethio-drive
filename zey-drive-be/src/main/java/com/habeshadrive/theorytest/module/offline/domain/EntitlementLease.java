package com.habeshadrive.theorytest.module.offline.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** A signed offline lease issued to a device (CONTRACT §6). */
@Entity
@Table(name = "entitlement_leases")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EntitlementLease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private Device device;

    @Column(nullable = false)
    @Builder.Default
    private Boolean premium = false;

    @Column(name = "key_id", length = 100)
    private String keyId;

    @Column(name = "issued_at", nullable = false)
    @Builder.Default
    private Instant issuedAt = Instant.now();

    @Column(name = "lease_until", nullable = false)
    private Instant leaseUntil;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    /** The token's jti (V4). */
    @Column(name = "jti")
    private UUID jti;

    /** Package code the lease was issued for; null for the free tier (V4). */
    @Column(name = "package_code", length = 50)
    private String packageCode;
}
