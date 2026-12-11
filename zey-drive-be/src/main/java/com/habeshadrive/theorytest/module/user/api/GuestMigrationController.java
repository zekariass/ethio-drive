package com.habeshadrive.theorytest.module.user.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.user.dto.request.GuestMigrateHistoryRequest;
import com.habeshadrive.theorytest.module.user.dto.response.GuestMigrateHistoryResponse;
import com.habeshadrive.theorytest.module.user.service.GuestMigrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/users/guest")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Guest Migration", description = "Migrate history from an old guest user to the current guest user")
public class GuestMigrationController {

    private final GuestMigrationService guestMigrationService;
    private final SecurityUtils securityUtils;

    @PostMapping("/migrate-history")
    @Operation(
        summary = "Migrate old guest user history",
        description = "Moves all records (subscriptions, entitlements, learning progress, etc.) " +
                      "from an old guest user to the currently authenticated new guest user. " +
                      "The new user id is extracted from the access token — never accepted from the request body."
    )
    public ResponseEntity<ApiResponse<GuestMigrateHistoryResponse>> migrateGuestHistory(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody GuestMigrateHistoryRequest request) {

        UUID currentUserId = securityUtils.getUserIdFromUserDetails(userDetails);
        log.info("Guest migration endpoint called by user={} for old_user_id={}", currentUserId, request.getOldUserId());

        GuestMigrateHistoryResponse response = guestMigrationService.migrateGuestHistory(
                request.getOldUserId(), currentUserId);

        return ResponseEntity.ok(ApiResponse.success(response, "Guest history migrated successfully"));
    }
}
