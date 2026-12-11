package com.habeshadrive.theorytest.module.support.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.service.EmailService;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.support.domain.ReportIssue;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import com.habeshadrive.theorytest.module.support.dto.request.CreateReportIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ReportIssueResponse;
import com.habeshadrive.theorytest.module.support.repository.ReportIssueRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportIssueService {

    private final ReportIssueRepository reportIssueRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;

    @Transactional
    public ReportIssueResponse createReport(UUID userId, CreateReportIssueRequest request) {
        Jurisdiction jurisdiction = jurisdictionRepository.findById(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));

        Question question = questionRepository.findById(request.getQuestionId())
                .orElseThrow(() -> new ResourceNotFoundException("Question", "id", request.getQuestionId()));

        ReportIssue report = ReportIssue.builder()
                .jurisdiction(jurisdiction)
                .question(question)
                .userId(userId)
                .issueType(request.getIssueType())
                .description(request.getDescription())
                .status(ReportIssueStatus.NEW)
                .build();

        report = reportIssueRepository.save(report);

        log.info("User {} created issue report {} for question {}", userId, report.getId(), question.getId());

        sendConfirmationEmail(userId, report);

        return toResponse(report);
    }

    public ReportIssueResponse getReportById(UUID userId, Long id) {
        ReportIssue report = reportIssueRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("ReportIssue", "id", id));
        return toResponse(report);
    }

    public PageResponse<ReportIssueResponse> getAllReports(UUID userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ReportIssue> reportPage = reportIssueRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
        
        return PageResponse.<ReportIssueResponse>builder()
                .content(reportPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(reportPage.getNumber())
                        .size(reportPage.getSize())
                        .totalElements(reportPage.getTotalElements())
                        .totalPages(reportPage.getTotalPages())
                        .build())
                .build();
    }

    public PageResponse<ReportIssueResponse> getReportsByStatus(UUID userId, ReportIssueStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ReportIssue> reportPage = reportIssueRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, status, pageable);
        
        return PageResponse.<ReportIssueResponse>builder()
                .content(reportPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(reportPage.getNumber())
                        .size(reportPage.getSize())
                        .totalElements(reportPage.getTotalElements())
                        .totalPages(reportPage.getTotalPages())
                        .build())
                .build();
    }

    private void sendConfirmationEmail(UUID userId, ReportIssue report) {
        try {
            var user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            if (user == null || user.getEmail() == null) {
                log.warn("Cannot send confirmation email - user {} not found or has no email", userId);
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reportId", report.getId());
            variables.put("questionId", report.getQuestion().getId());
            variables.put("issueType", report.getIssueType().name());
            variables.put("status", report.getStatus().name());
            variables.put("description", report.getDescription());

            emailService.sendTemplateEmail(
                    user.getEmail(),
                    "Issue Report Confirmation - Report #" + report.getId(),
                    "report-issue-confirmation",
                    variables
            );

            log.info("Sent confirmation email for report {} to user {}", report.getId(), userId);
        } catch (Exception e) {
            log.error("Failed to send confirmation email for report {}", report.getId(), e);
        }
    }

    public void sendAdminReplyEmail(UUID userId, ReportIssue report) {
        try {
            var user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            if (user == null || user.getEmail() == null) {
                log.warn("Cannot send admin reply email - user {} not found or has no email", userId);
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reportId", report.getId());
            variables.put("questionId", report.getQuestion().getId());
            variables.put("issueType", report.getIssueType().name());
            variables.put("status", report.getStatus().name());
            variables.put("description", report.getDescription());
            variables.put("adminResponse", report.getAdminResponse());

            emailService.sendTemplateEmail(
                    user.getEmail(),
                    "Response to Your Issue Report #" + report.getId(),
                    "report-issue-admin-reply",
                    variables
            );

            log.info("Sent admin reply email for report {} to user {}", report.getId(), userId);
        } catch (Exception e) {
            log.error("Failed to send admin reply email for report {}", report.getId(), e);
        }
    }

    private ReportIssueResponse toResponse(ReportIssue report) {
        return ReportIssueResponse.builder()
                .id(report.getId())
                .jurisdictionId(report.getJurisdiction().getId())
                .jurisdictionName(report.getJurisdiction().getName())
                .questionId(report.getQuestion().getId())
                .questionText(com.habeshadrive.theorytest.common.i18n.TextResolver.source(report.getQuestion().getTranslations(), com.habeshadrive.theorytest.module.content.domain.QuestionTranslation::getQuestionText))
                .userId(report.getUserId())
                .issueType(report.getIssueType())
                .description(report.getDescription())
                .status(report.getStatus())
                .adminResponse(report.getAdminResponse())
                .resolvedBy(report.getResolvedBy())
                .resolvedAt(report.getResolvedAt())
                .createdAt(report.getCreatedAt())
                .updatedAt(report.getUpdatedAt())
                .build();
    }
}
