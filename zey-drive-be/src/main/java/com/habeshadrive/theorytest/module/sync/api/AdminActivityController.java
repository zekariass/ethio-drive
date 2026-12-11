package com.habeshadrive.theorytest.module.sync.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.sync.service.SyncService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - User activity", description = "Offline usage summary per user")
@PreAuthorize("hasRole('ADMIN')")
public class AdminActivityController {

    private final SyncService syncService;

    @GetMapping("/{userId}/activity")
    @Operation(summary = "Activity summary", description = "Last seen, synced events by type, practice/mock/reading counts, "
            + "entitlement, free mock usage, devices and recent leases")
    public ResponseEntity<ApiResponse<Map<String, Object>>> activity(@PathVariable UUID userId) {
        return ResponseEntity.ok(ApiResponse.success(syncService.activity(userId)));
    }
}
