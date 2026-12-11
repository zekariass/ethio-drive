package com.habeshadrive.theorytest.module.license.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.license.dto.LeaseRequest;
import com.habeshadrive.theorytest.module.license.dto.LeaseResponse;
import com.habeshadrive.theorytest.module.license.service.LeaseService;
import com.habeshadrive.theorytest.module.license.service.LicenseKeyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/license")
@RequiredArgsConstructor
@Tag(name = "Licence (offline lease)", description = "CONTRACT §6")
public class LicenseController {

    private final LeaseService leaseService;
    private final LicenseKeyService keyService;
    private final SecurityUtils securityUtils;

    @PostMapping("/lease")
    @SecurityRequirement(name = "Bearer Authentication")
    @Operation(summary = "Issue a signed offline lease for this device",
               description = "Upserts the device, enforces the device limit, returns an EdDSA JWS. "
                       + "403 DEVICE_REVOKED when this device was signed out (send reclaim=true to take the seat back).")
    public ResponseEntity<ApiResponse<LeaseResponse>> lease(@AuthenticationPrincipal UserDetails user,
                                                            @RequestBody LeaseRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                leaseService.issue(securityUtils.getUserIdFromUserDetails(user), request)));
    }

    @GetMapping("/public-keys")
    @Operation(summary = "Lease verification keys", description = "[{keyId, alg: EdDSA, publicKey: base64url raw 32 bytes}]")
    public ResponseEntity<ApiResponse<List<Map<String, String>>>> publicKeys() {
        return ResponseEntity.ok(ApiResponse.success(keyService.publicKeys()));
    }
}
