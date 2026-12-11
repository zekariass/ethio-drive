package com.habeshadrive.theorytest.module.learning.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.util.SecurityUtils;
import com.habeshadrive.theorytest.module.learning.dto.PracticeDtos.*;
import com.habeshadrive.theorytest.module.learning.service.PracticeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Online practice and flags for the web (CONTRACT §7). Authenticated; accepts {@code ?lang}. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Practice")
public class PracticeController {

    private final PracticeService service;
    private final SecurityUtils securityUtils;

    @GetMapping("/practice/topics/{topicId}/questions")
    @Operation(summary = "Published questions of a topic (level 1 includes its children). 403 SUBSCRIPTION_REQUIRED for paid topics")
    public ApiResponse<TopicQuestions> topicQuestions(@AuthenticationPrincipal UserDetails user, @PathVariable Long topicId,
                                                      @RequestParam(required = false) Long licenceCategoryId,
                                                      @RequestParam(defaultValue = "true") boolean shuffle) {
        return ApiResponse.success(service.topicQuestions(securityUtils.getUserIdFromUserDetails(user), topicId, licenceCategoryId, shuffle));
    }

    @PostMapping("/practice/answer")
    @Operation(summary = "Check one answer: {isCorrect, correctOptionId, explanation}. Records the attempt")
    public ApiResponse<AnswerResult> answer(@AuthenticationPrincipal UserDetails user, @RequestBody AnswerRequest request) {
        return ApiResponse.success(service.answer(securityUtils.getUserIdFromUserDetails(user), request));
    }

    @GetMapping("/practice/progress")
    @Operation(summary = "Per-topic progress: answered, correct, total")
    public ApiResponse<List<TopicProgress>> progress(@AuthenticationPrincipal UserDetails user) {
        return ApiResponse.success(service.progress(securityUtils.getUserIdFromUserDetails(user)));
    }

    @GetMapping("/flags")
    public ApiResponse<PageResponse<FlagView>> flags(@AuthenticationPrincipal UserDetails user,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(PageResponse.from(service.flags(securityUtils.getUserIdFromUserDetails(user), page, size)));
    }

    @PostMapping("/flags/{questionId}")
    public ApiResponse<Void> flag(@AuthenticationPrincipal UserDetails user, @PathVariable Long questionId) {
        service.setFlag(securityUtils.getUserIdFromUserDetails(user), questionId, true);
        return ApiResponse.success();
    }

    @DeleteMapping("/flags/{questionId}")
    public ApiResponse<Void> unflag(@AuthenticationPrincipal UserDetails user, @PathVariable Long questionId) {
        service.setFlag(securityUtils.getUserIdFromUserDetails(user), questionId, false);
        return ApiResponse.success();
    }
}
