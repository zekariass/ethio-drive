package com.habeshadrive.theorytest.module.assessment.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.*;
import com.habeshadrive.theorytest.module.assessment.service.MockTestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

/** Online mock tests for the web (CONTRACT §5, §7). Authenticated. Accepts {@code ?lang}. */
@RestController
@RequestMapping("/api/v1/mock-tests")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Mock tests")
public class MockTestController {

    private final MockTestService service;
    private final SecurityUtils securityUtils;

    @GetMapping("/eligibility")
    @Operation(summary = "Whether the user can start a mock test (premium or free mock tests left)")
    public ApiResponse<Eligibility> eligibility(@AuthenticationPrincipal UserDetails user) {
        return ApiResponse.success(service.eligibility(securityUtils.getUserIdFromUserDetails(user)));
    }

    @PostMapping("/start")
    @Operation(summary = "Draw a new mock test (CONTRACT §5). 403 FREE_USAGE_EXCEEDED when not premium and no free mock left")
    public ResponseEntity<ApiResponse<SessionView>> start(@AuthenticationPrincipal UserDetails user,
                                                          @RequestBody(required = false) StartRequest request) {
        SessionView v = service.start(securityUtils.getUserIdFromUserDetails(user), request == null ? null : request.licenceCategoryId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(v));
    }

    @PostMapping("/{sessionId}/submit")
    @Operation(summary = "Submit all answers; graded on the server (score = correct count, passed = score >= passMark)")
    public ApiResponse<ResultView> submit(@AuthenticationPrincipal UserDetails user, @PathVariable Long sessionId,
                                          @RequestBody(required = false) SubmitRequest request) {
        return ApiResponse.success(service.submit(securityUtils.getUserIdFromUserDetails(user), sessionId, request));
    }

    @GetMapping("/{sessionId}/results")
    @Operation(summary = "Graded results with correct options and explanations")
    public ApiResponse<ResultView> results(@AuthenticationPrincipal UserDetails user, @PathVariable Long sessionId) {
        return ApiResponse.success(service.results(securityUtils.getUserIdFromUserDetails(user), sessionId));
    }

    @GetMapping("/{sessionId}")
    @Operation(summary = "Session; includes the questions (no answers) while in progress, for resuming")
    public ApiResponse<SessionView> session(@AuthenticationPrincipal UserDetails user, @PathVariable Long sessionId) {
        return ApiResponse.success(service.session(securityUtils.getUserIdFromUserDetails(user), sessionId));
    }

    @PostMapping("/{sessionId}/abandon")
    public ApiResponse<Void> abandon(@AuthenticationPrincipal UserDetails user, @PathVariable Long sessionId) {
        service.abandon(securityUtils.getUserIdFromUserDetails(user), sessionId);
        return ApiResponse.success();
    }

    @GetMapping
    @Operation(summary = "History, newest first. status = in_progress | completed | abandoned")
    public ApiResponse<PageResponse<SummaryView>> history(@AuthenticationPrincipal UserDetails user,
                                                          @RequestParam(required = false) String status,
                                                          @RequestParam(defaultValue = "0") int page,
                                                          @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(PageResponse.from(service.history(securityUtils.getUserIdFromUserDetails(user), status, page, size)));
    }
}
