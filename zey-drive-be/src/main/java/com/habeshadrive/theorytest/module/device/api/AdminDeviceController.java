package com.habeshadrive.theorytest.module.device.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.device.dto.DeviceView;
import com.habeshadrive.theorytest.module.device.service.DeviceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Devices", description = "A user's devices; revoke/restore (CONTRACT §6)")
@PreAuthorize("hasRole('ADMIN')")
public class AdminDeviceController {

    private final DeviceService deviceService;

    @GetMapping("/users/{userId}/devices")
    @Operation(summary = "List a user's devices (active first, then most recently seen)")
    public ResponseEntity<ApiResponse<List<DeviceView>>> list(@PathVariable UUID userId) {
        return ResponseEntity.ok(ApiResponse.success(deviceService.listForUser(userId)));
    }

    @PostMapping("/devices/{deviceId}/revoke")
    @Operation(summary = "Revoke a device", description = "Its next lease call gets 403 DEVICE_REVOKED; it cannot reclaim itself.")
    public ResponseEntity<ApiResponse<DeviceView>> revoke(@PathVariable Long deviceId) {
        return ResponseEntity.ok(ApiResponse.success(deviceService.adminRevoke(deviceId), "Device revoked"));
    }

    @PostMapping("/devices/{deviceId}/restore")
    @Operation(summary = "Restore a revoked device")
    public ResponseEntity<ApiResponse<DeviceView>> restore(@PathVariable Long deviceId) {
        return ResponseEntity.ok(ApiResponse.success(deviceService.adminRestore(deviceId), "Device restored"));
    }
}
