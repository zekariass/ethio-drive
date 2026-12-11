package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackageTranslation;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Resolves user-facing text of content entities in the current request's content language
 * ({@link ContentLanguageResolver}), with the Amharic fallback of {@link TextResolver}.
 * Each {@code xxxFallback} method returns {@code Boolean.TRUE} or null, ready for a DTO {@code fallback} field.
 */
@Component
@RequiredArgsConstructor
public class ContentText {

    private final ContentLanguageResolver languageResolver;

    public String lang() {
        return languageResolver.resolve();
    }

    public <T extends BaseTranslation> Localized<T> pick(Translatable<T> entity) {
        return entity == null ? Localized.empty() : TextResolver.pick(entity.getTranslations(), lang());
    }

    // ---- questions / options / explanations / tips
    public String question(Question q) {
        return pick(q).get(QuestionTranslation::getQuestionText);
    }

    public Boolean questionFallback(Question q) {
        return pick(q).fallbackFlag();
    }

    public String option(Option o) {
        return pick(o).get(OptionTranslation::getText);
    }

    public Boolean optionFallback(Option o) {
        return pick(o).fallbackFlag();
    }

    public String explanation(Explanation e) {
        return pick(e).get(ExplanationTranslation::getBody);
    }

    public Boolean explanationFallback(Explanation e) {
        return pick(e).fallbackFlag();
    }

    public String tip(Tip t) {
        return pick(t).get(TipTranslation::getContent);
    }

    public Boolean tipFallback(Tip t) {
        return pick(t).fallbackFlag();
    }

    // ---- topics / licence categories / signs / packages
    public String category(Category c) {
        return pick(c).get(CategoryTranslation::getName);
    }

    public String categoryDescription(Category c) {
        return pick(c).get(CategoryTranslation::getDescription);
    }

    public Boolean categoryFallback(Category c) {
        return pick(c).fallbackFlag();
    }

    public String licenceCategory(LicenceCategory lc) {
        return pick(lc).get(LicenceCategoryTranslation::getName);
    }

    public String licenceCategoryDescription(LicenceCategory lc) {
        return pick(lc).get(LicenceCategoryTranslation::getDescription);
    }

    public Boolean licenceCategoryFallback(LicenceCategory lc) {
        return pick(lc).fallbackFlag();
    }

    public String trafficSignCategory(TrafficSignCategory c) {
        return pick(c).get(TrafficSignCategoryTranslation::getName);
    }

    public String trafficSign(TrafficSign s) {
        return pick(s).get(TrafficSignTranslation::getName);
    }

    public String packageName(SubscriptionPackage p) {
        return pick(p).get(SubscriptionPackageTranslation::getName);
    }

    public String packageDescription(SubscriptionPackage p) {
        return pick(p).get(SubscriptionPackageTranslation::getDescription);
    }

    public String packageFeatures(SubscriptionPackage p) {
        return pick(p).get(SubscriptionPackageTranslation::getFeaturesMd);
    }

    public Boolean packageFallback(SubscriptionPackage p) {
        return pick(p).fallbackFlag();
    }
}
