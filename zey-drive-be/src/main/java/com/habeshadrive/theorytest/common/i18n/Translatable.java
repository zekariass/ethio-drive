package com.habeshadrive.theorytest.common.i18n;

import java.util.Optional;
import java.util.Set;

/** An entity whose user-facing text lives in a translation table. */
public interface Translatable<T extends BaseTranslation> {

    Set<T> getTranslations();

    default Optional<T> findTranslation(String languageCode) {
        if (getTranslations() == null || languageCode == null) {
            return Optional.empty();
        }
        return getTranslations().stream()
                .filter(t -> languageCode.equals(t.getLanguageCode()))
                .findFirst();
    }
}
