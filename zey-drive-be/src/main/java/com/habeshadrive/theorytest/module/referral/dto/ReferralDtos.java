package com.habeshadrive.theorytest.module.referral.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Referral partners, their codes and commissions: the learner, partner and back office views. */
public final class ReferralDtos {

    private ReferralDtos() { }

    // ---------- public / learner ----------

    /** GET /referrals/codes/{code}: whether a code works, for the share link and checkout. */
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CodeInfo {
        private String code;
        private boolean valid;
        private String displayName;
        private BigDecimal discountPercent;
    }

    /** GET /referrals/quote: the price this learner would pay for a package with a code. */
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class QuoteView {
        private String code;
        private boolean valid;
        /** NOT_FOUND | NOT_APPROVED | OWN_CODE | NOT_FIRST_PURCHASE when not valid. */
        private String reason;
        private String partnerName;
        private BigDecimal discountPercent;
        /** Today's price without the code (a sale included). */
        private long listMinor;
        /** What the learner pays with the code (equals listMinor when not valid). */
        private long payableMinor;
        private long discountMinor;
        private String currency;
    }

    // ---------- partner self-service ----------

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ApplyRequest {
        @NotBlank @Size(max = 120)
        private String displayName;
        /** instructor | school | influencer | other */
        @Size(max = 20)
        private String partnerType;
        @NotBlank @Size(max = 30)
        private String phone;
        @Size(max = 255)
        private String email;
        @Size(max = 500)
        private String socialLink;
        @Size(max = 2000)
        private String note;
        /** Optional wish for the code; capitals and digits, 3-20. */
        @Size(max = 40)
        private String preferredCode;
        @Size(max = 1000)
        private String payoutDetails;
    }

    /** PUT /referrals/me: what a partner may change themselves (not the code or rates). */
    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class SelfUpdateRequest {
        @Size(max = 30)
        private String phone;
        @Size(max = 255)
        private String email;
        @Size(max = 500)
        private String socialLink;
        @Size(max = 1000)
        private String payoutDetails;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PartnerSelf {
        private Long id;
        private String code;
        private String displayName;
        private String partnerType;
        private String status;
        private BigDecimal commissionPercent;
        private BigDecimal discountPercent;
        private String phone;
        private String email;
        private String socialLink;
        private String payoutDetails;
        private String applicationNote;
        private Instant createdAt;
        private Instant approvedAt;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Stats {
        /** Learners whose first purchase earned a commission (cancelled ones excluded). */
        private long students;
        private long owedMinor;
        private long paidMinor;
        private long owedCount;
        private long paidCount;
    }

    /** One commission as the partner sees it: no learner identity. */
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PartnerCommission {
        private Long id;
        private long baseAmountMinor;
        private BigDecimal commissionPercent;
        private long commissionMinor;
        private String status;
        private String payoutReference;
        private Instant createdAt;
        private Instant paidAt;
    }

    /** GET /referrals/me: null partner when the user has not applied. */
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Me {
        private PartnerSelf partner;
        private Stats stats;
        private List<PartnerCommission> commissions;
    }

    // ---------- back office ----------

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class PartnerWrite {
        @NotBlank @Size(max = 120)
        private String displayName;
        @Size(max = 20)
        private String partnerType;
        /** Optional on create (one is made from the name); a change is refused once payments used the code. */
        @Size(max = 40)
        private String code;
        @DecimalMin("0") @DecimalMax("100")
        private BigDecimal commissionPercent;
        @DecimalMin("0") @DecimalMax("90")
        private BigDecimal discountPercent;
        @Size(max = 30)
        private String phone;
        @Size(max = 255)
        private String email;
        @Size(max = 500)
        private String socialLink;
        @Size(max = 1000)
        private String payoutDetails;
        @Size(max = 2000)
        private String adminNote;
        /** The partner's Zey Drive account by email: null keeps it, blank unlinks it. */
        @Size(max = 255)
        private String userEmail;
        /** On create only: pending (default) or approved. */
        @Size(max = 20)
        private String status;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class StatusWrite {
        /** pending | approved | suspended | rejected */
        @NotBlank
        private String status;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PartnerAdmin {
        private Long id;
        private String code;
        private String displayName;
        private String partnerType;
        private String status;
        private BigDecimal commissionPercent;
        private BigDecimal discountPercent;
        private String phone;
        private String email;
        private String socialLink;
        private String payoutDetails;
        private String applicationNote;
        private String adminNote;
        private UUID userId;
        private String userEmail;
        private String userName;
        private Instant createdAt;
        private Instant approvedAt;
        /** Payments that used the code (any status); the code is fixed once this is above 0. */
        private long referredPayments;
        private Stats stats;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CommissionAdmin {
        private Long id;
        private Long partnerId;
        private String partnerName;
        private String partnerCode;
        private Long paymentId;
        private String paymentReference;
        private UUID learnerUserId;
        private String learnerEmail;
        private String learnerName;
        private long baseAmountMinor;
        private BigDecimal commissionPercent;
        private long commissionMinor;
        private String status;
        private String payoutReference;
        private Instant paidAt;
        private Instant cancelledAt;
        private String cancelReason;
        private Instant createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class MarkPaidRequest {
        @NotEmpty @Size(max = 500)
        private List<Long> ids;
        @NotBlank @Size(max = 120)
        private String payoutReference;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CancelRequest {
        @NotBlank @Size(max = 1000)
        private String reason;
    }
}
