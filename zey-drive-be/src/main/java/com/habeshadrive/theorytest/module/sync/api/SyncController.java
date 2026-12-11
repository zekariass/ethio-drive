package com.habeshadrive.theorytest.module.sync.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.sync.dto.SyncPullResponse;
import com.habeshadrive.theorytest.module.sync.dto.SyncPushRequest;
import com.habeshadrive.theorytest.module.sync.dto.SyncPushResponse;
import com.habeshadrive.theorytest.module.sync.service.SyncService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sync")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Sync", description = "Offline event outbox push and pull (CONTRACT §7)")
public class SyncController {

    private final SyncService syncService;
    private final SecurityUtils securityUtils;

    @PostMapping("/push")
    @Operation(summary = "Push offline events (gzip accepted, at most 500 per call)",
               description = "Idempotent by event id. Returns accepted ids, rejected [{id, reason}], failed [{id, reason}] "
                       + "(temporary: keep and retry), serverTime and a fresh lease.")
    public ResponseEntity<ApiResponse<SyncPushResponse>> push(@AuthenticationPrincipal UserDetails user,
                                                              @RequestBody SyncPushRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                syncService.push(securityUtils.getUserIdFromUserDetails(user), request)));
    }

    @GetMapping("/pull")
    @Operation(summary = "Changes since a server time",
               description = "since = the serverTime of the previous pull (omit for everything). "
                       + "deviceId (query or X-Device-Id header) only bumps last_seen.")
    public ResponseEntity<ApiResponse<SyncPullResponse>> pull(@AuthenticationPrincipal UserDetails user,
                                                              @RequestParam(required = false) String since,
                                                              @RequestParam(required = false) String deviceId,
                                                              @RequestHeader(value = "X-Device-Id", required = false) String deviceHeader) {
        return ResponseEntity.ok(ApiResponse.success(syncService.pull(securityUtils.getUserIdFromUserDetails(user),
                since, deviceId != null ? deviceId : deviceHeader)));
    }
}
