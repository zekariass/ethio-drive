package com.habeshadrive.theorytest.module.gamification.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.gamification.dto.response.LeaderboardResponse;
import com.habeshadrive.theorytest.module.gamification.dto.response.MyRankResponse;
import com.habeshadrive.theorytest.module.gamification.service.LeaderboardPublicService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/leaderboard")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Gamification", description = "Leaderboards and rankings")
public class GamificationController {
    
    private final LeaderboardPublicService leaderboardService;
    private final SecurityUtils securityUtils;
    
    @GetMapping
    @Operation(summary = "Get leaderboard for active jurisdiction",
               description = "Get leaderboard with top N users plus current user's rank")
    public ResponseEntity<ApiResponse<LeaderboardResponse>> getLeaderboard(
            @AuthenticationPrincipal UserDetails userDetails,
            @Parameter(description = "Period type (daily, weekly, monthly, total)", required = true)
            @RequestParam String periodType,
            @Parameter(description = "Period start date (ISO format YYYY-MM-DD, required for daily/weekly/monthly)")
            @RequestParam(required = false) String periodStart) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        LeaderboardResponse response = leaderboardService.getLeaderboard(userId, periodType, periodStart);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
    
    @GetMapping("/my-rank")
    @Operation(summary = "Get current user's rank details",
               description = "Get user's rank across all period types for active jurisdiction")
    public ResponseEntity<ApiResponse<MyRankResponse>> getMyRank(
            @AuthenticationPrincipal UserDetails userDetails) {
        UUID userId = securityUtils.getUserIdFromUserDetails(userDetails);
        MyRankResponse response = leaderboardService.getMyRank(userId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
