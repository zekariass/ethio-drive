package com.habeshadrive.theorytest.common.i18n.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

/** GET /api/v1/admin/translations/coverage */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TranslationCoverageResponse {

    private List<LanguageInfo> languages;
    private List<EntityCoverage> entities;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LanguageInfo {
        private String code;
        private String nativeName;
        private Boolean isSource;
        private Boolean isUiEnabled;
        private Boolean isContentEnabled;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EntityCoverage {
        private String entity;
        /** live items (not deleted) */
        private long total;
        /** per language code */
        private Map<String, LanguageCoverage> byLanguage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LanguageCoverage {
        private long translated;
        private long published;
        private long stale;
        private long missing;
        /** published / total * 100, one decimal */
        private double percentPublished;
    }
}
