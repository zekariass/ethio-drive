package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.ReplyReportIssueRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateReportIssueStatusRequest;
import com.habeshadrive.theorytest.module.support.domain.ReportIssue;
import com.habeshadrive.theorytest.module.support.domain.ReportIssueStatus;
import com.habeshadrive.theorytest.module.support.dto.response.ReportIssueResponse;
import com.habeshadrive.theorytest.module.support.repository.ReportIssueRepository;
import com.habeshadrive.theorytest.module.support.service.ReportIssueService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminReportIssueService {

    private final ReportIssueRepository reportIssueRepository;
    private final ReportIssueService reportIssueService;

    public ReportIssueResponse getReportById(Long id) {
        ReportIssue report = reportIssueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ReportIssue", "id", id));
        return toResponse(report);
    }

    public PageResponse<ReportIssueResponse> getAllReports(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ReportIssue> reportPage = reportIssueRepository.findAllByOrderByCreatedAtDesc(pageable);
        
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

    public PageResponse<ReportIssueResponse> getReportsByStatus(ReportIssueStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ReportIssue> reportPage = reportIssueRepository.findByStatusOrderByCreatedAtDesc(status, pageable);
        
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

    @Transactional
    public ReportIssueResponse replyToReport(UUID adminId, Long id, ReplyReportIssueRequest request) {
        ReportIssue report = reportIssueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ReportIssue", "id", id));

        report.setAdminResponse(request.getAdminResponse());
        report.setStatus(request.getStatus());
        
        if (request.getStatus() == ReportIssueStatus.RESOLVED || request.getStatus() == ReportIssueStatus.CLOSED) {
            report.setResolvedBy(adminId);
            report.setResolvedAt(Instant.now());
        }

        report = reportIssueRepository.save(report);

        log.info("Admin {} replied to report {}", adminId, id);

        reportIssueService.sendAdminReplyEmail(report.getUserId(), report);

        return toResponse(report);
    }

    @Transactional
    public ReportIssueResponse updateStatus(Long id, UpdateReportIssueStatusRequest request) {
        ReportIssue report = reportIssueRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ReportIssue", "id", id));

        report.setStatus(request.getStatus());
        report = reportIssueRepository.save(report);

        log.info("Updated report {} status to {}", id, request.getStatus());

        return toResponse(report);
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
