package com.habeshadrive.theorytest.module.content.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;

import java.util.List;

/** Public read API responses (resolved strings; {@code fallback} only when true). */
public final class PublicContentDtos {

    private PublicContentDtos() {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TopicView(Long id, String code, Long parentId, String name, String description, String icon,
                            Integer sort, Boolean isFree, Long questionCount, List<Long> licenceCategoryIds,
                            List<Long> sectionIds, Boolean fallback, List<TopicView> children) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BookView(Long id, String code, String number, String title, String description, Integer sort,
                           Boolean isFree, List<Long> licenceCategoryIds, Integer sectionCount,
                           Integer freeSectionCount, Boolean fallback, List<SectionNode> sections) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SectionNode(Long id, Long bookId, Long parentId, String number, Integer lesson, String title,
                              Integer sort, Boolean isFree, Boolean locked, List<Long> licenceCategoryIds, Boolean fallback,
                              List<SectionNode> children) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SectionView(Long id, Long bookId, String bookCode, String bookNumber, Long parentId,
                              String number, Integer lesson, String title,
                              Integer sort, Boolean isFree, Boolean locked, String bodyMd, String mediaBaseUrl,
                              Long questionCount, List<Long> topicIds, SectionRef previous, SectionRef next,
                              Boolean fallback) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SectionRef(Long id, String number, Integer lesson, String title) {
    }

    /** Where a question or sign is taught: "Chapter {bookNumber} · Lesson {lesson}". */
    public record LessonRef(Long id, String bookNumber, Integer lesson) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SignCategoryView(Long id, String code, String name, String description, Integer sort,
                                   String mediaKey, String mediaUrl, Boolean fallback, List<SignView> signs) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SignView(Long id, Long categoryId, String code, String name, String description, String mediaKey,
                           String mediaUrl, Long sectionId, String sectionNumber, LessonRef section,
                           Integer sort, Boolean fallback,
                           Boolean isFree, Boolean locked) {
    }

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LicenceCategoryView(Long id, String code, String name, String description, Integer sort,
                                      Boolean isDefault, Long questionCount, Boolean fallback) {
    }

    @Builder
    public record SettingsView(int maxOptions, int freeMockTests, String mediaBaseUrl) {
    }
}
