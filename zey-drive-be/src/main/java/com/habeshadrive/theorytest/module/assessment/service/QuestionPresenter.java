package com.habeshadrive.theorytest.module.assessment.service;

import com.habeshadrive.theorytest.common.i18n.ContentText;
import com.habeshadrive.theorytest.common.i18n.Localized;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.OptionView;
import com.habeshadrive.theorytest.module.assessment.dto.MockTestDtos.QuestionView;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.ExplanationRepository;
import com.habeshadrive.theorytest.module.content.repository.OptionRepository;
import com.habeshadrive.theorytest.module.content.service.LessonNumbers;
import com.habeshadrive.theorytest.module.content.service.MediaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Renders questions and options in the request language for the online mock and practice endpoints. */
@Component
@RequiredArgsConstructor
public class QuestionPresenter {

    private final ContentText text;
    private final MediaService mediaService;
    private final OptionRepository optionRepository;
    private final ExplanationRepository explanationRepository;

    /** questionId → its live options in position order. */
    public Map<Long, List<Option>> options(Collection<Long> questionIds) {
        if (questionIds.isEmpty()) {
            return Map.of();
        }
        return optionRepository.findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(questionIds).stream()
                .collect(Collectors.groupingBy(o -> o.getQuestion().getId(), LinkedHashMap::new, Collectors.toList()));
    }

    public Map<Long, Explanation> explanations(Collection<Long> questionIds) {
        if (questionIds.isEmpty()) {
            return Map.of();
        }
        return explanationRepository.findByQuestionIdInAndDeletedAtIsNull(questionIds).stream()
                .collect(Collectors.toMap(e -> e.getQuestion().getId(), Function.identity(), (a, b) -> a));
    }

    /**
     * @param order        option ids in display order (null = position order)
     * @param revealAnswer include isCorrect on options
     */
    public QuestionView question(Question q, List<Option> options, List<Long> order, boolean revealAnswer) {
        Localized<QuestionTranslation> t = text.pick(q);
        return QuestionView.builder().id(q.getId()).code(q.getCode()).topicId(q.getCategory().getId())
                .type(q.getQuestionType()).text(t.get(QuestionTranslation::getQuestionText))
                .mediaKey(key(q.getMediaAsset())).mediaUrl(mediaService.url(q.getMediaAsset()))
                .options(optionViews(options, order, revealAnswer)).fallback(t.fallbackFlag()).build();
    }

    public List<OptionView> optionViews(List<Option> options, List<Long> order, boolean revealAnswer) {
        List<Option> list = new ArrayList<>(options == null ? List.of() : options);
        if (order != null && !order.isEmpty()) {
            Map<Long, Integer> idx = new HashMap<>();
            for (int i = 0; i < order.size(); i++) {
                idx.put(order.get(i), i);
            }
            list.sort(Comparator.comparingInt(o -> idx.getOrDefault(o.getId(), Integer.MAX_VALUE)));
        }
        return list.stream().map(o -> {
            Localized<OptionTranslation> t = text.pick(o);
            return OptionView.builder().id(o.getId()).text(o.shownText(t.get(OptionTranslation::getText)))
                    .mediaKey(key(o.getMediaAsset())).mediaUrl(mediaService.url(o.getMediaAsset()))
                    .isCorrect(revealAnswer ? Boolean.TRUE.equals(o.getIsCorrect()) : null)
                    .fallback(t.fallbackFlag()).build();
        }).toList();
    }

    public String explanation(Explanation e) {
        return e == null ? null : LessonNumbers.withoutSourceNote(text.pick(e).get(ExplanationTranslation::getBody));
    }

    private static String key(MediaAsset a) {
        return a == null ? null : a.getKey();
    }
}
