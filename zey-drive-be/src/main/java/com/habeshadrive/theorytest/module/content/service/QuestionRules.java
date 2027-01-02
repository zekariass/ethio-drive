package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.OptionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.QuestionDraft;

import java.util.*;
import java.util.function.Predicate;

/**
 * CONTRACT §2 question rules, enforced identically for admin saves and imports:
 * exactly one correct option; 2..maxOptions options (TRUE_FALSE exactly 2); unique option text per language;
 * topic and sections exist; at least one section (always for imports, for published questions in the admin);
 * published questions have an explanation; media exist; explanation in the Markdown dialect.
 */
public final class QuestionRules {

    public static final Set<String> TYPES = Set.of(Question.TYPE_SINGLE_CHOICE, Question.TYPE_TRUE_FALSE);
    public static final Set<String> STATUSES = Set.of(Question.STATUS_DRAFT, Question.STATUS_IN_REVIEW, Question.STATUS_PUBLISHED);

    private QuestionRules() {
    }

    /**
     * @param requireSectionsAlways true for imports (CONTRACT §2), false for admin drafts (published still need one)
     */
    public static List<String> validate(QuestionDraft q, int maxOptions, boolean requireSectionsAlways,
                                        boolean topicExists, List<String> missingSections,
                                        Predicate<String> mediaExists, Set<String> knownLanguages) {
        List<String> errors = new ArrayList<>();
        String type = q.getType() == null ? Question.TYPE_SINGLE_CHOICE : q.getType();
        String status = q.getStatus() == null ? Question.STATUS_DRAFT : q.getStatus();
        if (!TYPES.contains(type)) {
            errors.add("type must be SINGLE_CHOICE or TRUE_FALSE, got '" + type + "'");
        }
        if (!STATUSES.contains(status)) {
            errors.add("status must be draft, in_review or published, got '" + status + "'");
        }
        if (q.getDifficulty() != null && (q.getDifficulty() < 1 || q.getDifficulty() > 3)) {
            errors.add("difficulty must be 1..3");
        }
        if (ContentDrafts.blank(ContentDrafts.am(q.getText()))) {
            errors.add("text.am is required");
        }
        checkLanguages(errors, "text", q.getText(), knownLanguages);
        if (!topicExists) {
            errors.add("topic '" + (q.getTopic() != null ? q.getTopic() : q.getTopicId()) + "' does not exist");
        }
        for (String s : missingSections) {
            errors.add("section '" + s + "' does not exist");
        }
        int sectionCount = (q.getSections() == null ? 0 : q.getSections().size())
                + (q.getSectionIds() == null ? 0 : q.getSectionIds().size());
        if (sectionCount == 0 && (requireSectionsAlways || Question.STATUS_PUBLISHED.equals(status))) {
            errors.add("at least one section is required");
        }
        List<OptionDraft> options = q.getOptions() == null ? List.of() : q.getOptions();
        int max = Math.min(maxOptions, ContentSettingsService.HARD_MAX_OPTIONS);
        if (Question.TYPE_TRUE_FALSE.equals(type)) {
            if (options.size() != 2) {
                errors.add("TRUE_FALSE needs exactly 2 options, got " + options.size());
            }
        } else if (options.size() < 2 || options.size() > max) {
            errors.add("needs 2.." + max + " options, got " + options.size());
        }
        long correct = options.stream().filter(o -> Boolean.TRUE.equals(o.getCorrect())).count();
        if (correct != 1) {
            errors.add("exactly one option must be correct, got " + correct);
        }
        Map<String, Set<String>> seen = new HashMap<>();
        for (int i = 0; i < options.size(); i++) {
            OptionDraft o = options.get(i);
            Map<String, String> text = ContentDrafts.optionText(o);
            String am = ContentDrafts.am(text);
            if (ContentDrafts.blank(am) && ContentDrafts.blank(o.getMedia())) {
                errors.add("option " + (i + 1) + ": text.am (or media) is required");
            }
            checkLanguages(errors, "option " + (i + 1) + " text", text, knownLanguages);
            if (text != null) {
                for (Map.Entry<String, String> e : text.entrySet()) {
                    if (ContentDrafts.blank(e.getValue())) {
                        continue;
                    }
                    String norm = e.getValue().trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
                    if (!seen.computeIfAbsent(e.getKey(), k -> new HashSet<>()).add(norm)) {
                        errors.add("option " + (i + 1) + ": duplicate option text [" + e.getKey() + "] '" + e.getValue().trim() + "'");
                    }
                }
            }
            if (!ContentDrafts.blank(o.getMedia()) && mediaExists != null && !mediaExists.test(o.getMedia())) {
                errors.add("option " + (i + 1) + ": media '" + o.getMedia() + "' does not exist");
            }
        }
        if (Question.STATUS_PUBLISHED.equals(status) && ContentDrafts.blank(ContentDrafts.am(q.getExplanation()))) {
            errors.add("explanation.am is required for a published question");
        }
        checkLanguages(errors, "explanation", q.getExplanation(), knownLanguages);
        if (q.getExplanation() != null) {
            q.getExplanation().forEach((lang, md) ->
                    MarkdownDialect.validate(md, mediaExists).forEach(e -> errors.add("explanation [" + lang + "] " + e)));
        }
        if (!ContentDrafts.blank(q.getMedia()) && mediaExists != null && !mediaExists.test(q.getMedia())) {
            errors.add("media '" + q.getMedia() + "' does not exist");
        }
        return errors;
    }

    static void checkLanguages(List<String> errors, String what, Map<String, String> text, Set<String> known) {
        if (text == null || known == null) {
            return;
        }
        for (String lang : text.keySet()) {
            if (!known.contains(lang)) {
                errors.add(what + ": unknown language '" + lang + "'");
            }
        }
    }
}
