package com.habeshadrive.theorytest.module.payment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

/** What a refund changed, so the admin sees it at once. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminRefundResponse {

    private AdminPaymentListResponse payment;

    /**
     * shortened (time removed, access continues until accessUntil) | ended (no access left from this) |
     * unchanged (the payment added no access of its own, e.g. bought while a lifetime was held) |
     * already_ended (the access had already ended) | none (the payment gave no access).
     */
    private String accessAction;

    /** The learner's access end after the refund (null = lifetime still held or no access). */
    private Instant accessUntil;

    /** An earlier subscription that this payment had replaced and that was given back. */
    private Long restoredEntitlementId;
    private Instant restoredUntil;

    /** none | cancelled | already_paid | already_cancelled. */
    private String commissionAction;
    private Long commissionMinor;
    private String partnerCode;

    /** Plain-language notes for the admin (what to do by hand). */
    private List<String> notes;
}
