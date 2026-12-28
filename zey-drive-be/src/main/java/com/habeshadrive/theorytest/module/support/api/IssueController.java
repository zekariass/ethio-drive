package com.habeshadrive.theorytest.module.support.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmitIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmittedIssue;
import com.habeshadrive.theorytest.module.support.service.IssueService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/issues")
@RequiredArgsConstructor
@Tag(name = "Issues", description = "Report a problem (website and app; signing in is optional)")
public class IssueController {

    private final IssueService issueService;

    @PostMapping
    @Operation(summary = "Report a problem")
    public ResponseEntity<ApiResponse<SubmittedIssue>> submit(@Valid @RequestBody SubmitIssueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(issueService.submit(CurrentUser.idOrNull(), request)));
    }
}
