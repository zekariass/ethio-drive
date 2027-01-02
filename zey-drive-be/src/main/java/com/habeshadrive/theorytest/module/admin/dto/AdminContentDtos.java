package com.habeshadrive.theorytest.module.admin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Admin content API responses (BE-2). Text fields are language maps {"am": "...", "om": "..."} containing every
 * stored translation (any status); use the generic /admin/{entity}/{id}/translations API for status and staleness.
 */
public final class AdminContentDtos {

    private AdminContentDtos() {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TopicAdmin(Long id, String code, Long parentId, String parentCode, Map<String, String> name,
                             Map<String, String> description, Integer sort, Boolean isFree, Boolean effectiveFree,
                             String icon, Boolean active, List<Long> licenceCategoryIds, List<Long> sectionIds,
                             List<String> sectionNumbers, Long questionCount, List<TopicAdmin> children) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BookAdmin(Long id, String code, String number, Map<String, String> title,
                            Map<String, String> description, Integer sort, Boolean isFree, Boolean active,
                            List<Long> licenceCategoryIds, Integer sectionCount, List<SectionAdmin> sections) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SectionAdmin(Long id, Long bookId, String bookCode, Long parentId, String number,
                               Map<String, String> title, Map<String, String> bodyMd, Integer sort, Boolean isFree,
                               Boolean effectiveFree, Boolean active, Integer targetQuestions,
                               List<Long> licenceCategoryIds, Long questionCount, List<Long> signIds,
                               Instant updatedAt, List<SectionAdmin> children) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OptionAdmin(Long id, Integer position, Map<String, String> text, Boolean correct, String media,
                              String mediaUrl) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record QuestionAdmin(Long id, String code, String type, Long topicId, String topicCode, List<Long> sectionIds,
                                List<String> sectionNumbers, Integer difficulty, Boolean shuffleOptions, String media,
                                String mediaUrl, String status, String sourceRef, Boolean active, Map<String, String> text,
                                List<OptionAdmin> options, Long explanationId, Map<String, String> explanation,
                                Instant createdAt, Instant updatedAt) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record QuestionListItem(Long id, String code, String type, String status, Boolean active, Long topicId,
                                   String topicCode, List<String> sectionNumbers, Integer difficulty, String text,
                                   Integer optionCount, Boolean hasExplanation, String media, Instant updatedAt) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SignCategoryAdmin(Long id, String code, Map<String, String> name, Map<String, String> description,
                                    Integer sort, String media, String mediaUrl, Boolean active, Integer signCount) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    /** free: learners without a package see it. approval: waiting | returned for a co-owner's new sign, else absent. */
    public record SignAdmin(Long id, String code, Long categoryId, String categoryCode, Map<String, String> name,
                            Map<String, String> description, String media, String mediaUrl, Long sectionId,
                            String sectionNumber, Integer sort, Boolean active, Boolean free, String approval) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MediaAdmin(Long id, String key, String mime, Integer width, Integer height, String sha256, Long size,
                             String storage, String url, Instant updatedAt, Boolean used) {
    }

    /** PUT /admin/content/traffic-signs/{id}/approval body. note: optional, kept in the change log. */
    public record SignApprovalRequest(Boolean approved, String note) {
    }

    /** PUT /admin/content/questions/{id}/status body. note: optional, kept in the change log (e.g. why it was sent back). */
    public record StatusRequest(String status, String note) {
    }

    /** GET /admin/content/review/summary: what an admin still has to look at. */
    public record ReviewSummary(long questionsInReview, long signsWaiting, long changesToCheck, long total) {
    }

    /** One row of the content change log. */
    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ContentChangeView(Long id, String entityType, Long entityId, String entityLabel, String action,
                                    String summary, String changedBy, String changedByRole, Instant changedAt,
                                    Boolean needsReview, String reviewedBy, Instant reviewedAt) {
    }

    /** POST /admin/content/review/changes/checked body. */
    public record ChangeIdsRequest(List<Long> ids) {
    }

    /** PUT /admin/content/settings body (both optional). */
    public record SettingsRequest(Integer maxOptions, Integer freeMockTests) {
    }

    /** POST /admin/content/markdown/validate body and response. */
    public record MarkdownRequest(String md) {
    }

    public record MarkdownCheck(boolean valid, List<String> errors, String teaser, List<String> mediaKeys,
                                int tableRows, int proseLength) {
    }

    /** POST /admin/content/releases body. */
    public record ReleaseRequest(String notes) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReleaseAdmin(Long id, Integer version, String lang, Instant publishedAt, String publishedBy,
                               String sha256, Long size, String storageKey, Integer mediaCount, String notes,
                               String minAppVersion) {
    }

    @Builder
    public record CoverageSection(Long id, String number, String title, Long bookId, String bookCode, int depth,
                                  long published, long unpublished, int target, Integer targetOverride, String status,
                                  int proseLength, int tableRows, int signs, List<Long> topicIds) {
    }

    @Builder
    public record CoverageTopic(Long topicId, String code, String name, Long parentId, long published, int target,
                                String status) {
    }

    @Builder
    public record CoverageTotals(int sections, int green, int amber, int red, long published, long target) {
    }

    @Builder
    public record CoverageReport(CoverageTotals totals, List<CoverageSection> sections, List<CoverageTopic> topics) {
    }
}
