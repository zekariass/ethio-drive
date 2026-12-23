package com.habeshadrive.theorytest.module.referral.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.referral.dto.ReferralDtos.*;
import com.habeshadrive.theorytest.module.referral.service.ReferralPartnerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

/** Referral codes for learners (look up, price preview) and the partner's own page (apply, earnings). */
@RestController
@RequestMapping("/api/v1/referrals")
@RequiredArgsConstructor
@Tag(name = "Referrals", description = "Partner codes, applications and earnings")
public class ReferralController {

    private final ReferralPartnerService service;
    private final SecurityUtils securityUtils;

    @GetMapping("/codes/{code}")
    @Operation(summary = "Whether a referral code works (public): partner name and discount when it does")
    public ResponseEntity<ApiResponse<CodeInfo>> code(@PathVariable String code) {
        return ResponseEntity.ok(ApiResponse.success(service.codeInfo(code)));
    }

    @GetMapping("/quote")
    @SecurityRequirement(name = "Bearer Authentication")
    @Operation(summary = "The price this learner pays for a package with a code",
            description = "valid=false with reason NOT_FOUND | NOT_APPROVED | OWN_CODE | NOT_FIRST_PURCHASE when the code cannot be used.")
    public ResponseEntity<ApiResponse<QuoteView>> quote(@AuthenticationPrincipal UserDetails userDetails,
                                                        @RequestParam String code,
                                                        @RequestParam Long packageId) {
        return ResponseEntity.ok(ApiResponse.success(
                service.quote(securityUtils.getUserIdFromUserDetails(userDetails), code, packageId)));
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "Bearer Authentication")
    @Operation(summary = "My partner record, totals and recent commissions (partner null when not applied)")
    public ResponseEntity<ApiResponse<Me>> me(@AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(ApiResponse.success(service.me(securityUtils.getUserIdFromUserDetails(userDetails))));
    }

    @PostMapping("/apply")
    @SecurityRequirement(name = "Bearer Authentication")
    @Operation(summary = "Apply to be a referral partner (an admin approves)")
    public ResponseEntity<ApiResponse<Me>> apply(@AuthenticationPrincipal UserDetails userDetails,
                                                 @Valid @RequestBody ApplyRequest body) {
        return ResponseEntity.ok(ApiResponse.success(
                service.apply(securityUtils.getUserIdFromUserDetails(userDetails), body)));
    }

    @PutMapping("/me")
    @SecurityRequirement(name = "Bearer Authentication")
    @Operation(summary = "Update my contact and payout details")
    public ResponseEntity<ApiResponse<Me>> updateMe(@AuthenticationPrincipal UserDetails userDetails,
                                                    @Valid @RequestBody SelfUpdateRequest body) {
        return ResponseEntity.ok(ApiResponse.success(
                service.updateSelf(securityUtils.getUserIdFromUserDetails(userDetails), body)));
    }
}
