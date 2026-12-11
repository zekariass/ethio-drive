package com.habeshadrive.theorytest.common.i18n;

import java.util.Collection;
import java.util.function.Function;

/**
 * Picks the translation to show for a requested language (CONTRACT §1 and IMPLEMENTATION_PLAN §6.3).
 * <ol>
 *   <li>The requested language, when present and usable (source language: any status; others: published).</li>
 *   <li>Otherwise Amharic ({@link #SOURCE_LANGUAGE}), flagged as fallback.</li>
 *   <li>Otherwise any row, flagged as fallback.</li>
 * </ol>
 */
public final class TextResolver {

    public static final String SOURCE_LANGUAGE = "am";

    private TextResolver() {
    }

    public static <T extends BaseTranslation> Localized<T> pick(Collection<T> translations, String lang) {
        if (translations == null || translations.isEmpty()) {
            return Localized.empty();
        }
        String requested = lang == null || lang.isBlank() ? SOURCE_LANGUAGE : lang;
        T source = null;
        T any = null;
        for (T t : translations) {
            String code = t.getLanguageCode();
            if (requested.equals(code) && isUsable(t)) {
                return new Localized<>(t, false);
            }
            if (SOURCE_LANGUAGE.equals(code)) {
                source = t;
            }
            if (any == null || isUsable(t) && !isUsable(any)) {
                any = t;
            }
        }
        if (source != null) {
            return new Localized<>(source, !SOURCE_LANGUAGE.equals(requested));
        }
        return new Localized<>(any, true);
    }

    /** Shortcut for single-field entities: the resolved text or null. */
    public static <T extends BaseTranslation> String text(Collection<T> translations, String lang, Function<T, String> field) {
        return pick(translations, lang).get(field);
    }

    /** Shortcut: the source-language (Amharic) value of a field, or null. */
    public static <T extends BaseTranslation> String source(Collection<T> translations, Function<T, String> field) {
        if (translations == null) {
            return null;
        }
        for (T t : translations) {
            if (SOURCE_LANGUAGE.equals(t.getLanguageCode())) {
                return field.apply(t);
            }
        }
        return null;
    }

    static boolean isUsable(BaseTranslation t) {
        return SOURCE_LANGUAGE.equals(t.getLanguageCode()) || TranslationStatus.PUBLISHED.equals(t.getStatus());
    }
}
