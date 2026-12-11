package com.habeshadrive.theorytest.common.i18n;

import java.util.function.Function;

/**
 * The translation chosen for one item, plus whether it is a fallback (CONTRACT §1).
 *
 * @param translation the chosen row, or null when the item has no text at all
 * @param fallback    true when the requested language was missing and another language (normally am) was used
 */
public record Localized<T extends BaseTranslation>(T translation, boolean fallback) {

    private static final Localized<?> EMPTY = new Localized<>(null, false);

    @SuppressWarnings("unchecked")
    public static <T extends BaseTranslation> Localized<T> empty() {
        return (Localized<T>) EMPTY;
    }

    /** Field value of the chosen translation, or null. */
    public String get(Function<T, String> field) {
        return translation == null ? null : field.apply(translation);
    }

    /** {@code Boolean.TRUE} when this is a fallback, otherwise null (so JSON omits the flag). */
    public Boolean fallbackFlag() {
        return fallback ? Boolean.TRUE : null;
    }

    public String languageCode() {
        return translation == null ? null : translation.getLanguageCode();
    }
}
