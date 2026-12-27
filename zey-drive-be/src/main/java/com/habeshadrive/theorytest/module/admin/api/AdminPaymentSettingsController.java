package com.habeshadrive.theorytest.module.admin.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.payment.dto.PaymentSettingsAdminDtos.*;
import com.habeshadrive.theorytest.module.payment.service.AdminPaymentSettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Payment modes (online ArifPay / direct transfer verified by Veritas), the methods inside them,
 * and the accounts learners pay into. Admin only: these decide where money goes.
 */
@RestController
@RequestMapping("/api/v1/admin/billing")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Payment settings", description = "Payment modes, methods and receiving accounts")
@PreAuthorize("hasRole('ADMIN')")
public class AdminPaymentSettingsController {

    private final AdminPaymentSettingsService service;

    @GetMapping("/payment-settings")
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')")
    @Operation(summary = "Payment modes, methods, receiving accounts and verifier status")
    public ResponseEntity<ApiResponse<Settings>> get(@RequestParam(required = false) Long jurisdictionId) {
        return ResponseEntity.ok(ApiResponse.success(service.get(jurisdictionId)));
    }

    @PutMapping("/payment-channels/{channel}")
    @Operation(summary = "Enable or disable a payment mode (ONLINE_PAYMENT, MANUAL_TRANSFER)")
    public ResponseEntity<ApiResponse<Settings>> setChannel(@PathVariable String channel,
                                                            @RequestBody ChannelWrite body,
                                                            @RequestParam(required = false) Long jurisdictionId) {
        boolean enabled = body != null && Boolean.TRUE.equals(body.getEnabled());
        return ResponseEntity.ok(ApiResponse.success(service.setChannel(channel, enabled, jurisdictionId)));
    }

    @PutMapping("/payment-methods/{id}")
    @Operation(summary = "Update a payment method (active, name, order, instructions, Veritas rail, form fields)")
    public ResponseEntity<ApiResponse<Method>> updateMethod(@PathVariable Long id, @Valid @RequestBody MethodWrite body) {
        return ResponseEntity.ok(ApiResponse.success(service.updateMethod(id, body)));
    }

    @PostMapping("/payment-methods/{id}/receiving-accounts")
    @Operation(summary = "Add an account learners pay into")
    public ResponseEntity<ApiResponse<Account>> addAccount(@PathVariable Long id, @Valid @RequestBody AccountWrite body) {
        return ResponseEntity.ok(ApiResponse.success(service.addAccount(id, body)));
    }

    @PutMapping("/receiving-accounts/{id}")
    @Operation(summary = "Update a receiving account, including which fields learners see")
    public ResponseEntity<ApiResponse<Account>> updateAccount(@PathVariable Long id, @Valid @RequestBody AccountWrite body) {
        return ResponseEntity.ok(ApiResponse.success(service.updateAccount(id, body)));
    }

    @DeleteMapping("/receiving-accounts/{id}")
    @Operation(summary = "Delete a receiving account")
    public ResponseEntity<ApiResponse<Void>> deleteAccount(@PathVariable Long id) {
        service.deleteAccount(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
