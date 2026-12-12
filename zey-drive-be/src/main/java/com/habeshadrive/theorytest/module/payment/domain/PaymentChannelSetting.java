package com.habeshadrive.theorytest.module.payment.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/** On/off switch for a payment mode (ONLINE_PAYMENT, MANUAL_TRANSFER) per jurisdiction. */
@Entity
@Table(name = "payment_channel_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentChannelSetting {

    public static final String ONLINE = "ONLINE_PAYMENT";
    public static final String MANUAL = "MANUAL_TRANSFER";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "jurisdiction_id", nullable = false)
    private Long jurisdictionId;

    @Column(nullable = false, length = 30)
    private String channel;

    @Column(name = "is_enabled", nullable = false)
    @Builder.Default
    private Boolean isEnabled = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
