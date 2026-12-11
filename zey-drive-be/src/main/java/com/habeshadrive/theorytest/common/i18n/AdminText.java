package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackageTranslation;

/**
 * Source-language (Amharic) text for admin views, logs and legacy single-string fields.
 * Public endpoints must use {@link ContentText} (request language + fallback) instead.
 */
public final class AdminText {

    private AdminText() {
    }

    public static String question(Question q) {
        return q == null ? null : TextResolver.source(q.getTranslations(), QuestionTranslation::getQuestionText);
    }

    public static String option(Option o) {
        return o == null ? null : TextResolver.source(o.getTranslations(), OptionTranslation::getText);
    }

    public static String explanation(Explanation e) {
        return e == null ? null : TextResolver.source(e.getTranslations(), ExplanationTranslation::getBody);
    }

    public static String tip(Tip t) {
        return t == null ? null : TextResolver.source(t.getTranslations(), TipTranslation::getContent);
    }

    public static String category(Category c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), CategoryTranslation::getName);
    }

    public static String categoryDescription(Category c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), CategoryTranslation::getDescription);
    }

    public static String licenceCategory(LicenceCategory c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), LicenceCategoryTranslation::getName);
    }

    public static String licenceCategoryDescription(LicenceCategory c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), LicenceCategoryTranslation::getDescription);
    }

    public static String trafficSignCategory(TrafficSignCategory c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), TrafficSignCategoryTranslation::getName);
    }

    public static String trafficSignCategoryDescription(TrafficSignCategory c) {
        return c == null ? null : TextResolver.source(c.getTranslations(), TrafficSignCategoryTranslation::getDescription);
    }

    public static String trafficSign(TrafficSign s) {
        return s == null ? null : TextResolver.source(s.getTranslations(), TrafficSignTranslation::getName);
    }

    public static String trafficSignDescription(TrafficSign s) {
        return s == null ? null : TextResolver.source(s.getTranslations(), TrafficSignTranslation::getDescription);
    }

    public static String packageName(SubscriptionPackage p) {
        return p == null ? null : TextResolver.source(p.getTranslations(), SubscriptionPackageTranslation::getName);
    }

    public static String packageDescription(SubscriptionPackage p) {
        return p == null ? null : TextResolver.source(p.getTranslations(), SubscriptionPackageTranslation::getDescription);
    }
}
