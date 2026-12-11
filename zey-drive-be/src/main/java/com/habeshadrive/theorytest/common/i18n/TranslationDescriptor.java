package com.habeshadrive.theorytest.common.i18n;

import java.util.List;
import java.util.function.Function;

/**
 * Describes how an entity's translations are stored, for the generic admin translation API
 * ({@code /api/v1/admin/{slug}/{id}/translations}) and the coverage report.
 *
 * @param slug             URL segment, e.g. "questions"
 * @param entityClass      the translatable entity
 * @param translationClass its translation entity
 * @param table            translation table name
 * @param fkColumn         FK column in the translation table pointing to the entity
 * @param entityTable      the entity's table (for coverage)
 * @param entityFilterSql  SQL condition on alias {@code e} selecting live rows (e.g. "e.deleted_at IS NULL")
 * @param factory          creates a new, empty translation linked to the entity
 * @param fields           translatable fields in a fixed order (the order feeds the source hash)
 */
public record TranslationDescriptor<E extends Translatable<T>, T extends BaseTranslation>(
        String slug,
        Class<E> entityClass,
        Class<T> translationClass,
        String table,
        String fkColumn,
        String entityTable,
        String entityFilterSql,
        Function<E, T> factory,
        List<FieldSpec<T>> fields) {
}
