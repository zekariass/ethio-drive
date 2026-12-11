package com.habeshadrive.theorytest.common.i18n;

import java.util.List;
import java.util.function.BiConsumer;
import java.util.function.Function;

/**
 * One translatable field: its API name (and accepted aliases), DB column, whether it is required,
 * and accessors on the translation entity.
 */
public record FieldSpec<T extends BaseTranslation>(
        String name,
        String column,
        boolean required,
        Function<T, String> getter,
        BiConsumer<T, String> setter,
        List<String> aliases) {

    public static <T extends BaseTranslation> FieldSpec<T> of(String name, String column, boolean required,
                                                             Function<T, String> getter, BiConsumer<T, String> setter,
                                                             String... aliases) {
        return new FieldSpec<>(name, column, required, getter, setter, List.of(aliases));
    }

    public boolean matches(String key) {
        return name.equals(key) || aliases.contains(key);
    }
}
