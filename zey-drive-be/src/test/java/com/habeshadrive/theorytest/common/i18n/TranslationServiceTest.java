package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.domain.QuestionTranslation;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Status and staleness rules of translation rows: content files (import) versus the backoffice. */
class TranslationServiceTest {

    private TranslationService service;
    private Question question;

    @BeforeEach
    void setUp() {
        LanguageRepository languages = mock(LanguageRepository.class);
        Language am = Language.builder().code("am").isSource(true).build();
        Language om = Language.builder().code("om").isSource(false).build();
        when(languages.findByCodeAndDeletedAtIsNull(anyString())).thenAnswer(i -> switch ((String) i.getArgument(0)) {
            case "am" -> Optional.of(am);
            case "om" -> Optional.of(om);
            default -> Optional.empty();
        });
        service = new TranslationService(languages, mock(EntityManager.class));
        question = Question.builder().translations(new LinkedHashSet<>()).build();
    }

    private void importFile(String am, String omText) {
        service.applyMap(question, TranslationDescriptors.QUESTIONS,
                Map.of("am", Map.of("question", am), "om", Map.of("question", omText)), true);
    }

    private void backoffice(String omText, String status) {
        service.upsert(question, TranslationDescriptors.QUESTIONS, "om", Map.of("question", omText), status);
    }

    private QuestionTranslation row(String lang) {
        return question.findTranslation(lang).orElseThrow();
    }

    private boolean stale() {
        return !service.hash(TranslationDescriptors.QUESTIONS, row("am")).equals(row("om").getSourceHash());
    }

    /** What a learner who reads Oromo sees. */
    private String shown() {
        return TextResolver.text(question.getTranslations(), "om", QuestionTranslation::getQuestionText);
    }

    @Test
    void importedTranslationIsADraftAndLearnersKeepSeeingAmharic() {
        importFile("ጥያቄ", "Gaaffii");

        assertThat(row("om").getStatus()).isEqualTo(TranslationStatus.DRAFT);
        assertThat(row("am").getStatus()).isEqualTo(TranslationStatus.PUBLISHED);
        assertThat(shown()).isEqualTo("ጥያቄ");
    }

    @Test
    void reimportOfUnchangedTextKeepsTheReviewersApproval() {
        importFile("ጥያቄ", "Gaaffii");
        backoffice("Gaaffii", TranslationStatus.PUBLISHED);
        importFile("ጥያቄ", "Gaaffii");

        assertThat(row("om").getStatus()).isEqualTo(TranslationStatus.PUBLISHED);
        assertThat(stale()).isFalse();
        assertThat(shown()).isEqualTo("Gaaffii");
    }

    @Test
    void changedFileTextGoesBackToDraft() {
        importFile("ጥያቄ", "Gaaffii");
        backoffice("Gaaffii", TranslationStatus.PUBLISHED);
        importFile("ጥያቄ", "Gaaffii haaraa");

        assertThat(row("om").getStatus()).isEqualTo(TranslationStatus.DRAFT);
        assertThat(shown()).isEqualTo("ጥያቄ");
    }

    @Test
    void translationStaysStaleWhenOnlyTheAmharicChanged() {
        importFile("ጥያቄ", "Gaaffii");
        backoffice("Gaaffii", TranslationStatus.PUBLISHED);
        importFile("አዲስ ጥያቄ", "Gaaffii");
        assertThat(stale()).isTrue();

        importFile("አዲስ ጥያቄ", "Gaaffii"); // a later import must not hide the warning
        assertThat(stale()).isTrue();
    }

    @Test
    void newTextOrAnExplicitConfirmationClearsStale() {
        importFile("ጥያቄ", "Gaaffii");
        importFile("አዲስ ጥያቄ", "Gaaffii");
        assertThat(stale()).isTrue();
        importFile("አዲስ ጥያቄ", "Gaaffii haaraa");
        assertThat(stale()).isFalse();

        importFile("ሌላ ጥያቄ", "Gaaffii haaraa");
        assertThat(stale()).isTrue();
        backoffice("Gaaffii haaraa", TranslationStatus.PUBLISHED);
        assertThat(stale()).isFalse();
    }

    @Test
    void backofficeTextIsPublishedByDefault() {
        service.applyMap(question, TranslationDescriptors.QUESTIONS,
                Map.of("am", Map.of("question", "ጥያቄ"), "om", Map.of("question", "Gaaffii")));

        assertThat(row("om").getStatus()).isEqualTo(TranslationStatus.PUBLISHED);
    }
}
