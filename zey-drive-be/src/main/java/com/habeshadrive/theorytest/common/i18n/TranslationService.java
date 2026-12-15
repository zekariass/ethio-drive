package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationCoverageResponse;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationUpsertRequest;
import com.habeshadrive.theorytest.common.i18n.dto.TranslationView;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Reads and writes translation rows for any {@link Translatable} entity.
 * Used by the admin services (translations maps in create/update DTOs) and by the generic
 * admin translation API.
 */
@Service
@RequiredArgsConstructor
public class TranslationService {

    private static final String SEP = "\u001F";
    private static final com.fasterxml.jackson.databind.ObjectMapper JSON = new com.fasterxml.jackson.databind.ObjectMapper();

    private final LanguageRepository languageRepository;
    private final EntityManager entityManager;

    // ------------------------------------------------------------------ write helpers

    /** Language by code, or 400. */
    public Language language(String code) {
        if (code == null || code.isBlank()) {
            throw new BadRequestException("Language code is required");
        }
        return languageRepository.findByCodeAndDeletedAtIsNull(code.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new BadRequestException("Unknown language: " + code));
    }

    /**
     * Applies a {@code {"am": {"name": "..."}, "om": {...}}} map. Keys inside a language map are field
     * names (or aliases) of the descriptor; an optional "status" key sets the status. Missing languages
     * are left unchanged. A blank value clears an optional field; a language map with all fields blank
     * removes that (non-source) translation.
     */
    public <E extends Translatable<T>, T extends BaseTranslation> void applyMap(
            E entity, TranslationDescriptor<E, T> d, Map<String, ? extends Map<String, ?>> map) {
        applyMap(entity, d, map, false);
    }

    /**
     * @param imported true for content files: a new or changed translation without an explicit status becomes
     *                 {@code draft}, so learners never see file text that nobody approved. Unchanged text keeps
     *                 its status.
     */
    public <E extends Translatable<T>, T extends BaseTranslation> void applyMap(
            E entity, TranslationDescriptor<E, T> d, Map<String, ? extends Map<String, ?>> map, boolean imported) {
        if (map == null) {
            return;
        }
        // Amharic first so non-source hashes see the new source text
        List<String> langs = new ArrayList<>(map.keySet());
        langs.sort(Comparator.comparing(l -> TextResolver.SOURCE_LANGUAGE.equals(l) ? 0 : 1));
        for (String lang : langs) {
            Map<String, ?> raw = map.get(lang);
            if (raw == null) {
                continue;
            }
            Map<String, String> fields = new LinkedHashMap<>();
            String status = null;
            for (Map.Entry<String, ?> e : raw.entrySet()) {
                String value = e.getValue() == null ? null : String.valueOf(e.getValue());
                if ("status".equals(e.getKey())) {
                    status = value;
                } else {
                    fields.put(e.getKey(), value);
                }
            }
            boolean allBlank = fields.values().stream().allMatch(v -> v == null || v.isBlank());
            if (allBlank && !TextResolver.SOURCE_LANGUAGE.equals(lang)) {
                remove(entity, lang);
                continue;
            }
            upsert(entity, d, lang, fields, status, imported);
        }
    }

    /**
     * Lenient variant for admin DTOs typed {@code Map<String, Object>}: each language value may be a field map
     * ({"am": {"name": "..."}}) or a plain string ({"am": "..."}), which sets the descriptor's main (first required) field.
     */
    @SuppressWarnings("unchecked")
    public <E extends Translatable<T>, T extends BaseTranslation> void applyLoose(
            E entity, TranslationDescriptor<E, T> d, Map<String, ?> map) {
        if (map == null) {
            return;
        }
        Map<String, Map<String, ?>> normalized = new LinkedHashMap<>();
        for (Map.Entry<String, ?> e : map.entrySet()) {
            Object v = e.getValue();
            if (v == null) {
                continue;
            }
            if (v instanceof Map<?, ?> m) {
                normalized.put(e.getKey(), (Map<String, ?>) m);
            } else {
                Map<String, Object> single = new LinkedHashMap<>();
                String field = d.fields().stream().filter(FieldSpec::required).findFirst()
                        .orElse(d.fields().get(0)).name();
                single.put(field, String.valueOf(v));
                normalized.put(e.getKey(), single);
            }
        }
        applyMap(entity, d, normalized);
    }

    /** Same as {@link #applyLoose} for a JSON string (multipart form fields). Blank → no-op. */
    public <E extends Translatable<T>, T extends BaseTranslation> void applyJson(
            E entity, TranslationDescriptor<E, T> d, String json) {
        if (json == null || json.isBlank()) {
            return;
        }
        try {
            Map<String, Object> map = JSON.readValue(json, new com.fasterxml.jackson.core.type.TypeReference<>() {});
            applyLoose(entity, d, map);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new BadRequestException("translations must be a JSON object: {\"am\": {...}, \"om\": {...}}");
        }
    }

    /** Single-field convenience: sets the source (am) value of {@code field}. Null → no-op. */
    public <E extends Translatable<T>, T extends BaseTranslation> void setSource(
            E entity, TranslationDescriptor<E, T> d, String field, String value) {
        if (value != null) {
            Map<String, String> m = new LinkedHashMap<>();
            m.put(field, value);
            setSource(entity, d, m);
        }
    }

    /** Sets source-language (Amharic) fields, e.g. from the legacy base-text field of an admin request. */
    public <E extends Translatable<T>, T extends BaseTranslation> void setSource(
            E entity, TranslationDescriptor<E, T> d, Map<String, String> fields) {
        Map<String, String> nonNull = new LinkedHashMap<>();
        fields.forEach((k, v) -> {
            if (v != null) {
                nonNull.put(k, v);
            }
        });
        if (!nonNull.isEmpty()) {
            upsert(entity, d, TextResolver.SOURCE_LANGUAGE, nonNull, null);
        }
    }

    /**
     * Creates or updates one language row. Unknown field keys → 400.
     * The source hash of a translation moves to the current Amharic text only when the translation itself changes or
     * the caller sends a status (an explicit confirmation). Re-sending the same text keeps the old hash, so a
     * translation whose Amharic source changed stays stale.
     */
    public <E extends Translatable<T>, T extends BaseTranslation> T upsert(
            E entity, TranslationDescriptor<E, T> d, String lang, Map<String, String> fields, String status) {
        return upsert(entity, d, lang, fields, status, false);
    }

    private <E extends Translatable<T>, T extends BaseTranslation> T upsert(
            E entity, TranslationDescriptor<E, T> d, String lang, Map<String, String> fields, String status,
            boolean imported) {
        Language language = language(lang);
        if (status != null && !TranslationStatus.isValid(status)) {
            throw new BadRequestException("Invalid translation status: " + status);
        }
        T row = entity.findTranslation(language.getCode()).orElse(null);
        boolean created = row == null;
        if (created) {
            row = d.factory().apply(entity);
            row.setLanguage(language);
            row.setStatus(TranslationStatus.PUBLISHED);
        }
        String before = created ? null : hash(d, row);
        if (fields != null) {
            for (Map.Entry<String, String> e : fields.entrySet()) {
                FieldSpec<T> spec = d.fields().stream().filter(f -> f.matches(e.getKey())).findFirst()
                        .orElseThrow(() -> new BadRequestException("Unknown field '" + e.getKey() + "' for " + d.slug()));
                String value = e.getValue();
                spec.setter().accept(row, value == null || value.isBlank() ? null : value);
            }
        }
        for (FieldSpec<T> spec : d.fields()) {
            String v = spec.getter().apply(row);
            if (spec.required() && (v == null || v.isBlank())) {
                throw new BadRequestException("Field '" + spec.name() + "' is required for " + d.slug() + " [" + lang + "]");
            }
        }
        String after = hash(d, row);
        boolean changed = !after.equals(before);
        boolean isSource = Boolean.TRUE.equals(language.getIsSource());
        if (status != null) {
            row.setStatus(status);
        } else if (imported && changed && !isSource) {
            row.setStatus(TranslationStatus.DRAFT);
        }
        if (changed || status != null) {
            row.setTranslatedBy(currentUserId());
        }
        if (isSource) {
            row.setSourceHash(after);
        } else if (changed || status != null) {
            T src = entity.findTranslation(TextResolver.SOURCE_LANGUAGE).orElse(null);
            row.setSourceHash(src == null ? null : hash(d, src));
        }
        if (created) {
            entity.getTranslations().add(row);
        }
        return row;
    }

    /** 400 unless the entity has a source-language (am) row. Call after applying create requests. */
    public <T extends BaseTranslation> void requireSource(Translatable<T> entity, String what) {
        if (entity.findTranslation(TextResolver.SOURCE_LANGUAGE).isEmpty()) {
            throw new BadRequestException(what + ": Amharic (am) text is required");
        }
    }

    /** Removes a non-source translation. */
    public <T extends BaseTranslation> void remove(Translatable<T> entity, String lang) {
        if (TextResolver.SOURCE_LANGUAGE.equals(lang)) {
            throw new BadRequestException("The source language (am) cannot be removed");
        }
        entity.getTranslations().removeIf(t -> lang.equals(t.getLanguageCode()));
    }

    /** {"am": {"name": "..."}, ...} for admin responses. */
    public <E extends Translatable<T>, T extends BaseTranslation> Map<String, Map<String, String>> toMap(
            E entity, TranslationDescriptor<E, T> d) {
        Map<String, Map<String, String>> out = new LinkedHashMap<>();
        if (entity == null || entity.getTranslations() == null) {
            return out;
        }
        entity.getTranslations().stream()
                .sorted(Comparator.comparing(t -> t.getLanguage().getSortOrder() == null ? 0 : t.getLanguage().getSortOrder()))
                .forEach(t -> {
                    Map<String, String> f = new LinkedHashMap<>();
                    for (FieldSpec<T> spec : d.fields()) {
                        f.put(spec.name(), spec.getter().apply(t));
                    }
                    out.put(t.getLanguageCode(), f);
                });
        return out;
    }

    public <T extends BaseTranslation> String hash(TranslationDescriptor<?, T> d, T row) {
        String joined = d.fields().stream()
                .map(f -> Optional.ofNullable(f.getter().apply(row)).orElse(""))
                .collect(Collectors.joining(SEP));
        return sha256(joined);
    }

    public static String sha256(String s) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    // ------------------------------------------------------------------ generic admin API

    public TranslationDescriptor<?, ?> descriptor(String slug) {
        TranslationDescriptor<?, ?> d = TranslationDescriptors.BY_SLUG.get(slug);
        if (d == null) {
            throw new ResourceNotFoundException("No translations for entity type '" + slug + "'");
        }
        return d;
    }

    @Transactional(readOnly = true)
    public List<TranslationView> list(String slug, Long id) {
        return listTyped(descriptor(slug), id);
    }

    @Transactional
    public TranslationView put(String slug, Long id, String lang, TranslationUpsertRequest request) {
        return putTyped(descriptor(slug), id, lang, request);
    }

    @Transactional
    public List<TranslationView> putAll(String slug, Long id, Map<String, Map<String, Object>> map) {
        return putAllTyped(descriptor(slug), id, map);
    }

    @Transactional
    public void delete(String slug, Long id, String lang) {
        deleteTyped(descriptor(slug), id, lang);
    }

    private <E extends Translatable<T>, T extends BaseTranslation> E load(TranslationDescriptor<E, T> d, Long id) {
        E entity = entityManager.find(d.entityClass(), id);
        if (entity == null) {
            throw new ResourceNotFoundException(d.slug() + " " + id + " not found");
        }
        return entity;
    }

    private <E extends Translatable<T>, T extends BaseTranslation> List<TranslationView> listTyped(
            TranslationDescriptor<E, T> d, Long id) {
        E entity = load(d, id);
        T source = entity.findTranslation(TextResolver.SOURCE_LANGUAGE).orElse(null);
        String sourceHash = source == null ? null : hash(d, source);
        List<TranslationView> out = new ArrayList<>();
        for (Language l : languageRepository.findByDeletedAtIsNullOrderBySortOrderAsc()) {
            T row = entity.findTranslation(l.getCode()).orElse(null);
            TranslationView.TranslationViewBuilder b = TranslationView.builder()
                    .lang(l.getCode())
                    .languageId(l.getId())
                    .nativeName(l.getNativeName())
                    .isSource(l.getIsSource())
                    .isContentEnabled(l.getIsContentEnabled())
                    .exists(row != null);
            if (row != null) {
                Map<String, String> fields = new LinkedHashMap<>();
                for (FieldSpec<T> spec : d.fields()) {
                    fields.put(spec.name(), spec.getter().apply(row));
                }
                boolean stale = !Boolean.TRUE.equals(l.getIsSource()) && sourceHash != null
                        && !sourceHash.equals(row.getSourceHash());
                b.status(row.getStatus()).fields(fields).isStale(stale).updatedAt(row.getUpdatedAt());
            }
            out.add(b.build());
        }
        return out;
    }

    private <E extends Translatable<T>, T extends BaseTranslation> TranslationView putTyped(
            TranslationDescriptor<E, T> d, Long id, String lang, TranslationUpsertRequest request) {
        E entity = load(d, id);
        if (request == null || request.getFields() == null) {
            throw new BadRequestException("fields is required");
        }
        upsert(entity, d, lang, request.getFields(),
                request.getStatus() != null ? request.getStatus() : TranslationStatus.PUBLISHED);
        entityManager.flush();
        return listTyped(d, id).stream().filter(v -> v.getLang().equals(lang)).findFirst().orElseThrow();
    }

    private <E extends Translatable<T>, T extends BaseTranslation> List<TranslationView> putAllTyped(
            TranslationDescriptor<E, T> d, Long id, Map<String, Map<String, Object>> map) {
        E entity = load(d, id);
        applyMap(entity, d, map);
        entityManager.flush();
        return listTyped(d, id);
    }

    private <E extends Translatable<T>, T extends BaseTranslation> void deleteTyped(
            TranslationDescriptor<E, T> d, Long id, String lang) {
        E entity = load(d, id);
        remove(entity, lang);
    }

    // ------------------------------------------------------------------ coverage

    @Transactional(readOnly = true)
    public TranslationCoverageResponse coverage() {
        List<Language> languages = languageRepository.findByDeletedAtIsNullOrderBySortOrderAsc();
        List<TranslationCoverageResponse.EntityCoverage> entities = new ArrayList<>();
        for (TranslationDescriptor<?, ?> d : TranslationDescriptors.BY_SLUG.values()) {
            entities.add(coverageFor(d, languages));
        }
        return TranslationCoverageResponse.builder()
                .languages(languages.stream().map(l -> TranslationCoverageResponse.LanguageInfo.builder()
                        .code(l.getCode()).nativeName(l.getNativeName()).isSource(l.getIsSource())
                        .isUiEnabled(l.getIsUiEnabled()).isContentEnabled(l.getIsContentEnabled()).build()).toList())
                .entities(entities)
                .build();
    }

    private TranslationCoverageResponse.EntityCoverage coverageFor(TranslationDescriptor<?, ?> d, List<Language> languages) {
        String live = "SELECT e.id FROM " + d.entityTable() + " e WHERE " + d.entityFilterSql();
        long total = ((Number) entityManager.createNativeQuery("SELECT count(*) FROM (" + live + ") x")
                .getSingleResult()).longValue();
        String srcConcat = d.fields().stream()
                .map(f -> "coalesce(src." + f.column() + ", '')")
                .collect(Collectors.joining(" || chr(31) || "));
        String sql = "SELECT l.code, count(t.id), "
                + "count(t.id) FILTER (WHERE l.is_source OR t.status = 'published'), "
                + "count(t.id) FILTER (WHERE NOT l.is_source AND src.id IS NOT NULL AND (t.source_hash IS NULL OR "
                + "t.source_hash <> encode(sha256(convert_to(" + srcConcat + ", 'UTF8')), 'hex'))) "
                + "FROM languages l "
                + "LEFT JOIN " + d.table() + " t ON t.language_id = l.id AND t." + d.fkColumn() + " IN (" + live + ") "
                + "LEFT JOIN " + d.table() + " src ON src." + d.fkColumn() + " = t." + d.fkColumn()
                + " AND src.language_id = (SELECT id FROM languages WHERE is_source LIMIT 1) "
                + "WHERE l.deleted_at IS NULL GROUP BY l.code";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(sql).getResultList();
        Map<String, Object[]> byCode = new HashMap<>();
        for (Object[] r : rows) {
            byCode.put((String) r[0], r);
        }
        Map<String, TranslationCoverageResponse.LanguageCoverage> byLanguage = new LinkedHashMap<>();
        for (Language l : languages) {
            Object[] r = byCode.get(l.getCode());
            long translated = r == null ? 0 : ((Number) r[1]).longValue();
            long published = r == null ? 0 : ((Number) r[2]).longValue();
            long stale = r == null ? 0 : ((Number) r[3]).longValue();
            double pct = total == 0 ? 0 : Math.round(published * 1000.0 / total) / 10.0;
            byLanguage.put(l.getCode(), TranslationCoverageResponse.LanguageCoverage.builder()
                    .translated(translated).published(published).stale(stale)
                    .missing(Math.max(0, total - translated)).percentPublished(pct).build());
        }
        return TranslationCoverageResponse.EntityCoverage.builder()
                .entity(d.slug()).total(total).byLanguage(byLanguage).build();
    }

    private static UUID currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserDetails ud) {
            try {
                return UUID.fromString(ud.getUsername());
            } catch (IllegalArgumentException ignored) {
                return null;
            }
        }
        return null;
    }
}
