package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.*;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.QuestionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentWriter;
import com.habeshadrive.theorytest.module.content.service.MediaService;
import com.habeshadrive.theorytest.module.content.service.PublicContentService;
import com.habeshadrive.theorytest.module.content.service.QuestionRules;
import com.habeshadrive.theorytest.module.contentpack.service.ContentReleaseService;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Admin question CRUD (question + options + explanation in one payload), list filters, status, releases. */
@Service
@RequiredArgsConstructor
public class AdminQuestionContentService {

    private final ContentWriter writer;
    private final QuestionRepository questionRepository;
    private final OptionRepository optionRepository;
    private final ExplanationRepository explanationRepository;
    private final CategoryRepository categoryRepository;
    private final MediaService mediaService;
    private final ContentReleaseService releaseService;

    @Transactional(readOnly = true)
    public Page<QuestionListItem> list(Long topicId, Long sectionId, String status, String type, Boolean active,
                                       String q, int page, int size) {
        if (status != null && !status.isBlank() && !QuestionRules.STATUSES.contains(status)) {
            throw new BadRequestException("status must be draft, in_review or published");
        }
        Specification<Question> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.isNull(root.get("deletedAt")));
            if (topicId != null) {
                Set<Long> ids = new HashSet<>();
                ids.add(topicId);
                categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc().stream()
                        .filter(c -> c.getParentCategory() != null && c.getParentCategory().getId().equals(topicId))
                        .forEach(c -> ids.add(c.getId()));
                p.add(root.get("category").get("id").in(ids));
            }
            if (sectionId != null) {
                Join<Question, BookSection> s = root.join("sections");
                p.add(cb.equal(s.get("id"), sectionId));
                query.distinct(true);
            }
            if (status != null && !status.isBlank()) {
                p.add(cb.equal(root.get("status"), status));
            }
            if (type != null && !type.isBlank()) {
                p.add(cb.equal(root.get("questionType"), type.toUpperCase(Locale.ROOT)));
            }
            if (active != null) {
                p.add(cb.equal(root.get("active"), active));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                Subquery<Long> sq = query.subquery(Long.class);
                var t = sq.from(QuestionTranslation.class);
                sq.select(t.get("question").get("id"))
                        .where(cb.like(cb.lower(t.get("questionText")), like));
                p.add(cb.or(cb.like(cb.lower(root.get("code")), like), root.get("id").in(sq)));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
        Page<Question> result = questionRepository.findAll(spec,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 200), Sort.by(Sort.Direction.DESC, "updatedAt").and(Sort.by("id"))));
        List<Long> ids = result.getContent().stream().map(Question::getId).toList();
        Map<Long, Integer> optionCounts = new HashMap<>();
        optionRepository.findByQuestionIdInAndDeletedAtIsNullOrderByQuestionIdAscPositionAsc(ids)
                .forEach(o -> optionCounts.merge(o.getQuestion().getId(), 1, Integer::sum));
        Set<Long> withExplanation = new HashSet<>();
        explanationRepository.findByQuestionIdInAndDeletedAtIsNull(ids).forEach(e -> withExplanation.add(e.getQuestion().getId()));
        return result.map(x -> new QuestionListItem(x.getId(), x.getCode(), x.getQuestionType(), x.getStatus(), x.getActive(),
                x.getCategory().getId(), x.getCategory().getCode(), sectionNumbers(x), x.getDifficulty(),
                x.findTranslation("am").map(QuestionTranslation::getQuestionText).orElse(null),
                optionCounts.getOrDefault(x.getId(), 0), withExplanation.contains(x.getId()),
                x.getMediaAsset() == null ? null : x.getMediaAsset().getKey(), x.getUpdatedAt()));
    }

    @Transactional(readOnly = true)
    public QuestionAdmin get(Long id) {
        return view(find(id));
    }

    @Transactional
    public QuestionAdmin create(QuestionDraft d) {
        Question q = writer.upsertQuestion(d, null, false);
        writer.flush();
        return view(q);
    }

    @Transactional
    public QuestionAdmin update(Long id, QuestionDraft d) {
        Question q = writer.upsertQuestion(d, find(id), false);
        writer.flush();
        return view(q);
    }

    @Transactional
    public QuestionAdmin setStatus(Long id, String status) {
        if (status == null) {
            throw new BadRequestException("status is required");
        }
        Question q = writer.setStatus(find(id), status.trim().toLowerCase(Locale.ROOT));
        writer.flush();
        return view(q);
    }

    @Transactional
    public void deactivate(Long id) {
        find(id).setActive(false);
    }

    private Question find(Long id) {
        return questionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Question " + id + " not found"));
    }

    private QuestionAdmin view(Question q) {
        List<OptionAdmin> options = optionRepository.findByQuestionIdAndDeletedAtIsNullOrderByPosition(q.getId()).stream()
                .map(o -> {
                    String key = o.getMediaAsset() == null ? null : o.getMediaAsset().getKey();
                    return new OptionAdmin(o.getId(), o.getPosition(), AdminContentService.texts(o, OptionTranslation::getText),
                            o.getIsCorrect(), key, mediaService.url(key));
                }).toList();
        Explanation e = explanationRepository.findByQuestionIdInAndDeletedAtIsNull(List.of(q.getId())).stream()
                .findFirst().orElse(null);
        Map<String, String> explanation = e == null ? Map.of() : AdminContentService.texts(e, ExplanationTranslation::getBody);
        String key = q.getMediaAsset() == null ? null : q.getMediaAsset().getKey();
        return new QuestionAdmin(q.getId(), q.getCode(), q.getQuestionType(), q.getCategory().getId(), q.getCategory().getCode(),
                q.getSections().stream().sorted(Comparator.comparing(s -> PublicContentService.numberKey(s.getNumber())))
                        .map(BookSection::getId).toList(),
                sectionNumbers(q), q.getDifficulty(), q.getShuffleOptions(), key, mediaService.url(key), q.getStatus(),
                q.getSourceRef(), q.getActive(), AdminContentService.texts(q, QuestionTranslation::getQuestionText), options,
                e == null ? null : e.getId(), explanation, q.getCreatedAt(), q.getUpdatedAt());
    }

    private static List<String> sectionNumbers(Question q) {
        return q.getSections().stream().map(BookSection::getNumber)
                .sorted(Comparator.comparing(PublicContentService::numberKey)).toList();
    }

    // ------------------------------------------------------------------ releases

    @Transactional(readOnly = true)
    public List<ReleaseAdmin> releases() {
        return releaseService.list().stream().map(AdminQuestionContentService::release).toList();
    }

    @Transactional
    public List<ReleaseAdmin> publish(String notes) {
        return releaseService.publish(notes).stream().map(AdminQuestionContentService::release).toList();
    }

    static ReleaseAdmin release(ContentRelease r) {
        return new ReleaseAdmin(r.getId(), r.getVersion(), r.getLang(), r.getPublishedAt(),
                r.getPublishedBy() == null ? null : r.getPublishedBy().toString(), r.getSha256(), r.getSizeBytes(),
                r.getStorageKey(), r.getMedia() == null ? 0 : r.getMedia().size(), r.getNotes(), r.getMinAppVersion());
    }
}
