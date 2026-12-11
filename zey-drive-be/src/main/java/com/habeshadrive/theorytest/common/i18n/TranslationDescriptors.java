package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackageTranslation;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * All translatable entities. API field names keep the legacy admin vocabulary
 * (question.question, option.text, explanation.text, tip.content/tip) so the backoffice keeps working.
 */
public final class TranslationDescriptors {

    private TranslationDescriptors() {
    }

    public static final TranslationDescriptor<Question, QuestionTranslation> QUESTIONS = new TranslationDescriptor<>(
            "questions", Question.class, QuestionTranslation.class, "question_translations", "question_id",
            "questions", "e.deleted_at IS NULL",
            q -> { QuestionTranslation t = new QuestionTranslation(); t.setQuestion(q); return t; },
            List.of(FieldSpec.of("question", "question_text", true,
                    QuestionTranslation::getQuestionText, QuestionTranslation::setQuestionText, "questionText", "text")));

    public static final TranslationDescriptor<Option, OptionTranslation> OPTIONS = new TranslationDescriptor<>(
            "options", Option.class, OptionTranslation.class, "option_translations", "option_id",
            "options", "e.deleted_at IS NULL",
            o -> { OptionTranslation t = new OptionTranslation(); t.setOption(o); return t; },
            List.of(FieldSpec.of("text", "text", true, OptionTranslation::getText, OptionTranslation::setText)));

    public static final TranslationDescriptor<Explanation, ExplanationTranslation> EXPLANATIONS = new TranslationDescriptor<>(
            "explanations", Explanation.class, ExplanationTranslation.class, "explanation_translations", "explanation_id",
            "explanations", "e.deleted_at IS NULL",
            x -> { ExplanationTranslation t = new ExplanationTranslation(); t.setExplanation(x); return t; },
            List.of(FieldSpec.of("text", "body", true, ExplanationTranslation::getBody, ExplanationTranslation::setBody, "body")));

    public static final TranslationDescriptor<Tip, TipTranslation> TIPS = new TranslationDescriptor<>(
            "tips", Tip.class, TipTranslation.class, "tip_translations", "tip_id",
            "tips", "e.active = TRUE",
            x -> { TipTranslation t = new TipTranslation(); t.setTip(x); return t; },
            List.of(FieldSpec.of("content", "content", true, TipTranslation::getContent, TipTranslation::setContent, "tip", "text")));

    public static final TranslationDescriptor<Category, CategoryTranslation> CATEGORIES = new TranslationDescriptor<>(
            "categories", Category.class, CategoryTranslation.class, "category_translations", "category_id",
            "categories", "e.deleted_at IS NULL",
            c -> { CategoryTranslation t = new CategoryTranslation(); t.setCategory(c); return t; },
            List.of(FieldSpec.of("name", "name", true, CategoryTranslation::getName, CategoryTranslation::setName),
                    FieldSpec.of("description", "description", false, CategoryTranslation::getDescription, CategoryTranslation::setDescription)));

    public static final TranslationDescriptor<LicenceCategory, LicenceCategoryTranslation> LICENCE_CATEGORIES = new TranslationDescriptor<>(
            "licence-categories", LicenceCategory.class, LicenceCategoryTranslation.class, "licence_category_translations",
            "licence_category_id", "licence_categories", "TRUE",
            c -> { LicenceCategoryTranslation t = new LicenceCategoryTranslation(); t.setLicenceCategory(c); return t; },
            List.of(FieldSpec.of("name", "name", true, LicenceCategoryTranslation::getName, LicenceCategoryTranslation::setName),
                    FieldSpec.of("description", "description", false, LicenceCategoryTranslation::getDescription, LicenceCategoryTranslation::setDescription)));

    public static final TranslationDescriptor<TrafficSignCategory, TrafficSignCategoryTranslation> TRAFFIC_SIGN_CATEGORIES = new TranslationDescriptor<>(
            "traffic-sign-categories", TrafficSignCategory.class, TrafficSignCategoryTranslation.class,
            "traffic_sign_category_translations", "traffic_sign_category_id", "traffic_sign_categories", "e.deleted_at IS NULL",
            c -> { TrafficSignCategoryTranslation t = new TrafficSignCategoryTranslation(); t.setTrafficSignCategory(c); return t; },
            List.of(FieldSpec.of("name", "name", true, TrafficSignCategoryTranslation::getName, TrafficSignCategoryTranslation::setName),
                    FieldSpec.of("description", "description", false, TrafficSignCategoryTranslation::getDescription, TrafficSignCategoryTranslation::setDescription)));

    public static final TranslationDescriptor<TrafficSign, TrafficSignTranslation> TRAFFIC_SIGNS = new TranslationDescriptor<>(
            "traffic-signs", TrafficSign.class, TrafficSignTranslation.class, "traffic_sign_translations", "traffic_sign_id",
            "traffic_signs", "e.deleted_at IS NULL",
            s -> { TrafficSignTranslation t = new TrafficSignTranslation(); t.setTrafficSign(s); return t; },
            List.of(FieldSpec.of("name", "name", false, TrafficSignTranslation::getName, TrafficSignTranslation::setName),
                    FieldSpec.of("description", "description", false, TrafficSignTranslation::getDescription, TrafficSignTranslation::setDescription)));

    public static final TranslationDescriptor<Book, BookTranslation> BOOKS = new TranslationDescriptor<>(
            "books", Book.class, BookTranslation.class, "book_translations", "book_id", "books", "TRUE",
            b -> { BookTranslation t = new BookTranslation(); t.setBook(b); return t; },
            List.of(FieldSpec.of("title", "title", true, BookTranslation::getTitle, BookTranslation::setTitle),
                    FieldSpec.of("description", "description", false, BookTranslation::getDescription, BookTranslation::setDescription)));

    public static final TranslationDescriptor<BookSection, BookSectionTranslation> BOOK_SECTIONS = new TranslationDescriptor<>(
            "book-sections", BookSection.class, BookSectionTranslation.class, "book_section_translations", "book_section_id",
            "book_sections", "TRUE",
            s -> { BookSectionTranslation t = new BookSectionTranslation(); t.setBookSection(s); return t; },
            List.of(FieldSpec.of("title", "title", true, BookSectionTranslation::getTitle, BookSectionTranslation::setTitle),
                    FieldSpec.of("bodyMd", "body_md", false, BookSectionTranslation::getBodyMd, BookSectionTranslation::setBodyMd, "body")));

    public static final TranslationDescriptor<SubscriptionPackage, SubscriptionPackageTranslation> SUBSCRIPTION_PACKAGES = new TranslationDescriptor<>(
            "subscription-packages", SubscriptionPackage.class, SubscriptionPackageTranslation.class,
            "subscription_package_translations", "subscription_package_id", "subscription_packages", "TRUE",
            p -> { SubscriptionPackageTranslation t = new SubscriptionPackageTranslation(); t.setSubscriptionPackage(p); return t; },
            List.of(FieldSpec.of("name", "name", true, SubscriptionPackageTranslation::getName, SubscriptionPackageTranslation::setName),
                    FieldSpec.of("description", "description", false, SubscriptionPackageTranslation::getDescription, SubscriptionPackageTranslation::setDescription),
                    FieldSpec.of("featuresMd", "features_md", false, SubscriptionPackageTranslation::getFeaturesMd, SubscriptionPackageTranslation::setFeaturesMd)));

    /** slug → descriptor, in coverage-report order. */
    public static final Map<String, TranslationDescriptor<?, ?>> BY_SLUG;

    static {
        Map<String, TranslationDescriptor<?, ?>> m = new LinkedHashMap<>();
        for (TranslationDescriptor<?, ?> d : List.<TranslationDescriptor<?, ?>>of(LICENCE_CATEGORIES, CATEGORIES, BOOKS,
                BOOK_SECTIONS, QUESTIONS, OPTIONS, EXPLANATIONS, TIPS, TRAFFIC_SIGN_CATEGORIES, TRAFFIC_SIGNS,
                SUBSCRIPTION_PACKAGES)) {
            m.put(d.slug(), d);
        }
        BY_SLUG = java.util.Collections.unmodifiableMap(m);
    }
}
