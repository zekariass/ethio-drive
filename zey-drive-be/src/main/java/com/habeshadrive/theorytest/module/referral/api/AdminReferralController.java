package com.habeshadrive.theorytest.module.referral.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.referral.dto.ReferralDtos.*;
import com.habeshadrive.theorytest.module.referral.service.ReferralAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Referral partners and commission payouts. Admin only: these decide who earns money. */
@RestController
@RequestMapping("/api/v1/admin/referrals")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Referrals", description = "Partners, approval, rates and commission payouts")
@PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
public class AdminReferralController {

    private final ReferralAdminService service;
    private final SecurityUtils securityUtils;

    @GetMapping("/partners")
    @Operation(summary = "Partners with totals (filter: pending, approved, suspended, rejected)")
    public ResponseEntity<ApiResponse<List<PartnerAdmin>>> partners(@RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.success(service.listPartners(status)));
    }

    @GetMapping("/partners/{id}")
    @Operation(summary = "One partner with totals")
    public ResponseEntity<ApiResponse<PartnerAdmin>> partner(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(service.getPartner(id)));
    }

    @PostMapping("/partners")
    @Operation(summary = "Add a partner (pending or approved); a code is made from the name when none is given")
    public ResponseEntity<ApiResponse<PartnerAdmin>> create(@AuthenticationPrincipal UserDetails userDetails,
                                                            @Valid @RequestBody PartnerWrite body) {
        return ResponseEntity.ok(ApiResponse.success(
                service.createPartner(securityUtils.getUserIdFromUserDetails(userDetails), body)));
    }

    @PutMapping("/partners/{id}")
    @Operation(summary = "Edit a partner: rates, contact, payout, note, linked account; the code only before any payment used it")
    public ResponseEntity<ApiResponse<PartnerAdmin>> update(@PathVariable Long id, @Valid @RequestBody PartnerWrite body) {
        return ResponseEntity.ok(ApiResponse.success(service.updatePartner(id, body)));
    }

    @PutMapping("/partners/{id}/status")
    @Operation(summary = "Approve, suspend, reject or return a partner to pending")
    public ResponseEntity<ApiResponse<PartnerAdmin>> status(@AuthenticationPrincipal UserDetails userDetails,
                                                            @PathVariable Long id,
                                                            @Valid @RequestBody StatusWrite body) {
        return ResponseEntity.ok(ApiResponse.success(
                service.setStatus(securityUtils.getUserIdFromUserDetails(userDetails), id, body.getStatus())));
    }

    @GetMapping("/commissions")
    @Operation(summary = "Commissions (filter by partner and owed, paid, cancelled)")
    public ResponseEntity<ApiResponse<List<CommissionAdmin>>> commissions(@RequestParam(required = false) Long partnerId,
                                                                          @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.success(service.listCommissions(partnerId, status)));
    }

    @PostMapping("/commissions/mark-paid")
    @Operation(summary = "Record a payout for owed commissions (all must still be owed)")
    public ResponseEntity<ApiResponse<List<CommissionAdmin>>> markPaid(@AuthenticationPrincipal UserDetails userDetails,
                                                                       @Valid @RequestBody MarkPaidRequest body) {
        return ResponseEntity.ok(ApiResponse.success(service.markPaid(
                securityUtils.getUserIdFromUserDetails(userDetails), body.getIds(), body.getPayoutReference())));
    }

    @PostMapping("/commissions/{id}/cancel")
    @Operation(summary = "Cancel an owed commission, with a reason")
    public ResponseEntity<ApiResponse<CommissionAdmin>> cancel(@PathVariable Long id, @Valid @RequestBody CancelRequest body) {
        return ResponseEntity.ok(ApiResponse.success(service.cancel(id, body.getReason())));
    }
}
