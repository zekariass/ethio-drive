package com.habeshadrive.theorytest.common.i18n;

import java.util.Set;

public final class TranslationStatus {
    public static final String DRAFT = "draft";
    public static final String MACHINE = "machine";
    public static final String REVIEWED = "reviewed";
    public static final String PUBLISHED = "published";

    public static final Set<String> ALL = Set.of(DRAFT, MACHINE, REVIEWED, PUBLISHED);

    private TranslationStatus() {
    }

    public static boolean isValid(String status) {
        return status != null && ALL.contains(status);
    }
}
