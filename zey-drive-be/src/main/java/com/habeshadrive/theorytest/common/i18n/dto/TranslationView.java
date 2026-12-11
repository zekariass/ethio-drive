package com.habeshadrive.theorytest.common.i18n.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

/** One language's translation of one item (admin API). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TranslationView {
    private String lang;
    private Long languageId;
    private String nativeName;
    private Boolean isSource;
    private Boolean isContentEnabled;
    /** false when no row exists yet for this language */
    private Boolean exists;
    private String status;
    /** true when the Amharic source changed after this translation was saved */
    private Boolean isStale;
    private Map<String, String> fields;
    private Instant updatedAt;
}
