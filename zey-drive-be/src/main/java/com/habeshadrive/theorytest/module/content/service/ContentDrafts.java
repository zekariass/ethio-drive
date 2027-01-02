package com.habeshadrive.theorytest.module.content.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.habeshadrive.theorytest.module.content.domain.Option;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Write models shared by the importer (parsed from zey-drive-content/) and the admin API (request bodies).
 * Text fields are language maps {@code {"am": "...", "om": "..."}}; {@code am} is required where the field is required.
 * References may be given by id (admin) or by code/number (import); ids win when both are present.
 */
public final class ContentDrafts {

    private ContentDrafts() {
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class LicenceCategoryDraft {
        private String code;
        private Map<String, String> name;
        private Map<String, String> description;
        private Integer sort;
        private Boolean isDefault;
        private Boolean active;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class TopicDraft {
        private String code;
        /** Parent topic (level 1); null = this is a level-1 topic. */
        private Long parentId;
        private String parentCode;
        private Map<String, String> name;
        private Map<String, String> description;
        private Integer sort;
        private Boolean isFree;
        /** lucide icon name */
        private String icon;
        private Boolean active;
        private List<Long> licenceCategoryIds;
        /** licence category codes */
        private List<String> licenceCategories;
        private List<Long> sectionIds;
        /** book section numbers (category_sections) */
        private List<String> sections;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class BookDraft {
        private String code;
        private String number;
        private Map<String, String> title;
        private Map<String, String> description;
        private Integer sort;
        private Boolean isFree;
        private Boolean active;
        private List<Long> licenceCategoryIds;
        private List<String> licenceCategories;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SectionDraft {
        /** "1.1.1"; the parent is derived ("1.1"), the book from the first component unless bookId/bookCode is set. */
        private String number;
        private Long bookId;
        private String bookCode;
        private Map<String, String> title;
        /** Markdown body per language (CONTRACT §2.1). */
        private Map<String, String> bodyMd;
        private Integer sort;
        /** null = inherit from the book */
        private Boolean isFree;
        /** true to clear isFree back to "inherit" on update */
        private Boolean inheritFree;
        private Boolean active;
        private Integer targetQuestions;
        private List<Long> licenceCategoryIds;
        private List<String> licenceCategories;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class OptionDraft {
        /** Existing option id (admin updates); ignored by the importer, which matches by position. */
        private Long id;
        private Map<String, String> text;
        private Boolean correct;
        private String media;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class QuestionDraft {
        private String code;
        /** SINGLE_CHOICE | TRUE_FALSE */
        private String type;
        private Long topicId;
        /** topic code (level 2, or level 1) */
        private String topic;
        private List<Long> sectionIds;
        /** book section numbers */
        private List<String> sections;
        private Integer difficulty;
        private Boolean shuffleOptions;
        /** question image media key */
        private String media;
        /** draft | in_review | published */
        private String status;
        private String sourceRef;
        private Boolean active;
        private Map<String, String> text;
        @Builder.Default
        private List<OptionDraft> options = new ArrayList<>();
        private Map<String, String> explanation;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SignCategoryDraft {
        private String code;
        private Map<String, String> name;
        private Map<String, String> description;
        private Integer sort;
        private String media;
        private Boolean active;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SignDraft {
        private String code;
        private Long categoryId;
        /** sign category code */
        private String category;
        private Map<String, String> name;
        private Map<String, String> description;
        private String media;
        private Long sectionId;
        /** book section number */
        private String section;
        private Integer sort;
        private Boolean active;
    }

    /** Merge helper: {"am": a, "om": b} + {"am": c} per field → {"am": {f1: a, f2: c}, "om": {f1: b}}. */
    public static Map<String, Map<String, String>> byLanguage(Map<String, Map<String, String>> fields) {
        Map<String, Map<String, String>> out = new LinkedHashMap<>();
        fields.forEach((field, perLang) -> {
            if (perLang != null) {
                perLang.forEach((lang, value) -> out.computeIfAbsent(lang, k -> new LinkedHashMap<>()).put(field, value));
            }
        });
        return out;
    }

    /** The option's texts; for an option with a picture, {@link Option#PICTURE_ONLY} counts as empty. */
    public static Map<String, String> optionText(OptionDraft o) {
        if (o.getText() == null || blank(o.getMedia())) {
            return o.getText();
        }
        Map<String, String> out = new LinkedHashMap<>(o.getText());
        out.replaceAll((lang, text) -> Option.isPictureOnly(text) ? "" : text);
        return out;
    }

    public static String am(Map<String, String> m) {
        return m == null ? null : m.get("am");
    }

    public static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
