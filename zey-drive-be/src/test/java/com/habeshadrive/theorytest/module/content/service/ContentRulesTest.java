package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.admin.service.AdminContentService;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.OptionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.QuestionDraft;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/** CONTRACT §2 rules: question validation, the markdown dialect and the coverage target. */
class ContentRulesTest {

    private static final Set<String> LANGS = Set.of("am", "en");

    private static OptionDraft opt(String am, boolean correct) {
        return OptionDraft.builder().text(Map.of("am", am)).correct(correct).build();
    }

    private static QuestionDraft question(List<OptionDraft> options, String status, String explanation) {
        return QuestionDraft.builder().type("SINGLE_CHOICE").status(status).text(Map.of("am", "ጥያቄ"))
                .sections(List.of("1.1.1")).options(options)
                .explanation(explanation == null ? null : Map.of("am", explanation)).build();
    }

    private static List<String> validate(QuestionDraft q) {
        return QuestionRules.validate(q, 4, true, true, List.of(), k -> true, LANGS);
    }

    @Test
    void validQuestionPasses() {
        assertThat(validate(question(List.of(opt("ሀ", true), opt("ለ", false), opt("ሐ", false)), "published", "ምክንያቱም"))).isEmpty();
    }

    @Test
    void exactlyOneCorrectOption() {
        assertThat(validate(question(List.of(opt("ሀ", true), opt("ለ", true)), "draft", null)))
                .anyMatch(e -> e.contains("exactly one option must be correct"));
        assertThat(validate(question(List.of(opt("ሀ", false), opt("ለ", false)), "draft", null)))
                .anyMatch(e -> e.contains("exactly one option must be correct"));
    }

    @Test
    void optionCountAndDuplicates() {
        assertThat(validate(question(List.of(opt("ሀ", true)), "draft", null))).anyMatch(e -> e.contains("needs 2..4 options"));
        assertThat(validate(question(List.of(opt("ሀ", true), opt("ለ", false), opt("ሐ", false), opt("መ", false), opt("ሠ", false)), "draft", null)))
                .anyMatch(e -> e.contains("needs 2..4 options"));
        assertThat(validate(question(List.of(opt("ሀ", true), opt(" ሀ ", false)), "draft", null)))
                .anyMatch(e -> e.contains("duplicate option text"));
    }

    @Test
    void pictureOnlyOptionsMayShareTheStoredDash() {
        OptionDraft a = opt("—", true);
        a.setMedia("signs/a.png");
        OptionDraft b = opt("—", false);
        b.setMedia("signs/b.png");
        OptionDraft empty = opt("", false);
        empty.setMedia("signs/c.png");
        assertThat(QuestionRules.validate(question(List.of(a, b, empty), "draft", null), 4, false, true, List.of(), m -> true, null))
                .noneMatch(e -> e.startsWith("option"));
        // without a picture the dash is ordinary text
        assertThat(validate(question(List.of(opt("—", true), opt("—", false)), "draft", null)))
                .anyMatch(e -> e.contains("duplicate option text"));
    }

    @Test
    void publishedNeedsExplanationAndUnknownLanguagesRejected() {
        assertThat(validate(question(List.of(opt("ሀ", true), opt("ለ", false)), "published", null)))
                .anyMatch(e -> e.contains("explanation.am is required"));
        QuestionDraft q = question(List.of(opt("ሀ", true), opt("ለ", false)), "draft", null);
        q.setText(Map.of("am", "ጥያቄ", "xx", "?"));
        assertThat(validate(q)).isNotEmpty();
    }

    @Test
    void trueFalseNeedsTwoOptions() {
        QuestionDraft q = question(List.of(opt("እውነት", true), opt("ሐሰት", false), opt("ምናልባት", false)), "draft", null);
        q.setType("TRUE_FALSE");
        assertThat(validate(q)).anyMatch(e -> e.contains("TRUE_FALSE needs exactly 2 options"));
    }

    @Test
    void markdownDialect() {
        assertThat(MarkdownDialect.validate("## ርዕስ\n\nአንቀጽ።\n\n![](media:signs/a.png)", k -> true)).isEmpty();
        assertThat(MarkdownDialect.validate("# H1", k -> true)).isNotEmpty();
        assertThat(MarkdownDialect.validate("```\ncode\n```", k -> true)).isNotEmpty();
        assertThat(MarkdownDialect.validate("<div>x</div>", k -> true)).isNotEmpty();
        assertThat(MarkdownDialect.validate("![](https://example.com/a.png)", k -> true)).isNotEmpty();
        assertThat(MarkdownDialect.validate("![](media:missing.png)", k -> false)).isNotEmpty();
        assertThat(MarkdownDialect.mediaKeys("a ![](media:x/1.png) b ![](media:x/2.png)")).containsExactly("x/1.png", "x/2.png");
        assertThat(MarkdownDialect.firstParagraph("first para\nline two\n\nsecond")).startsWith("first para");
    }

    @Test
    void coverageTarget() {
        assertThat(AdminContentService.computedTarget(0, 0, 0)).isZero();
        assertThat(AdminContentService.computedTarget(100, 0, 0)).isEqualTo(3);
        assertThat(AdminContentService.computedTarget(2000, 0, 0)).isEqualTo(5);
        assertThat(AdminContentService.computedTarget(100, 53, 53)).isEqualTo(56);
        assertThat(AdminContentService.status(5, 5)).isEqualTo("green");
        assertThat(AdminContentService.status(3, 5)).isEqualTo("amber");
        assertThat(AdminContentService.status(2, 5)).isEqualTo("red");
        assertThat(AdminContentService.status(0, 0)).isEqualTo("green");
    }
}
