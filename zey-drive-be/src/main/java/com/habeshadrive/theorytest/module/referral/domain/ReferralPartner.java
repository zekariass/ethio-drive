package com.habeshadrive.theorytest.module.referral.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Someone who refers learners (instructor, driving school, influencer, ...). Only approved partners' codes work. */
@Entity
@Table(name = "referral_partners")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReferralPartner {

    public static final String PENDING = "pending";
    public static final String APPROVED = "approved";
    public static final String SUSPENDED = "suspended";
    public static final String REJECTED = "rejected";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(name = "display_name", nullable = false, length = 120)
    private String displayName;

    @Column(name = "partner_type", nullable = false, length = 20)
    @Builder.Default
    private String partnerType = "other";

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = PENDING;

    @Column(name = "commission_percent", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal commissionPercent = BigDecimal.TEN;

    @Column(name = "discount_percent", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal discountPercent = BigDecimal.TEN;

    private String phone;
    private String email;

    @Column(name = "social_link", length = 500)
    private String socialLink;

    @Column(name = "payout_details")
    private String payoutDetails;

    @Column(name = "application_note")
    private String applicationNote;

    @Column(name = "admin_note")
    private String adminNote;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "approved_by")
    private UUID approvedBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public boolean isApproved() {
        return APPROVED.equals(status);
    }
}
