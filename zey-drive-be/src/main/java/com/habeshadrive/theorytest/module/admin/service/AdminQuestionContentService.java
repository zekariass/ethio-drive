package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.CurrentUser;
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

/**
 * Admin question CRUD (question + options + explanation in one payload), list filters, status, releases.
 *
 * <p>Review: content staff (DATA_ENTRY) write questions as draft and submit them (in_review); only an admin
 * publishes, returns or unpublishes. A staff edit to a published question sends it back to in_review, so learners
 * never see wording an admin has not approved. Every write is logged ({@link ContentReviewService}).
 */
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
    private final ContentReviewService review;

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
        if (!CurrentUser.isAdmin()) {
            String status = d.getStatus() == null ? Question.STATUS_DRAFT : norm(d.getStatus());
            if (Question.STATUS_PUBLISHED.equals(status)) {
                throw AdminContentService.adminOnly("publish questions. Submit it for review instead");
            }
            d.setStatus(status);
            d.setActive(null); // a new question is on; switching it off is admin work
        }
        Question q = writer.upsertQuestion(d, null, false);
        writer.flush();
        review.record(ContentChange.QUESTION, q.getId(), q.getCode(), "create", "status: " + q.getStatus());
        return view(q);
    }

    @Transactional
    public QuestionAdmin update(Long id, QuestionDraft d) {
        Question existing = find(id);
        String before = existing.getStatus();
        boolean backToReview = false;
        if (!CurrentUser.isAdmin()) {
            // Switching a question off removes it from learners, so only an admin may (a full form sends it unchanged).
            if (d.getActive() != null && !d.getActive().equals(existing.getActive())) {
                throw AdminContentService.adminOnly("switch a question on or off");
            }
            d.setActive(null);
            String wanted = d.getStatus() == null ? null : norm(d.getStatus());
            if (Question.STATUS_PUBLISHED.equals(before)) {
                // A live question changed by content staff waits for an admin again.
                if (wanted == null || Question.STATUS_PUBLISHED.equals(wanted)) {
                    d.setStatus(Question.STATUS_IN_REVIEW);
                    backToReview = true;
                } else {
                    d.setStatus(wanted);
                }
            } else if (Question.STATUS_PUBLISHED.equals(wanted)) {
                throw AdminContentService.adminOnly("publish questions. Submit it for review instead");
            } else if (wanted != null) {
                d.setStatus(wanted);
            }
        }
        Question q = writer.upsertQuestion(d, existing, false);
        writer.flush();
        String summary = before.equals(q.getStatus()) ? null : "status: " + before + " → " + q.getStatus()
                + (backToReview ? " (edited after publishing; waits for an admin)" : "");
        review.record(ContentChange.QUESTION, q.getId(), q.getCode(), "update", summary);
        return view(q);
    }

    @Transactional
    public QuestionAdmin setStatus(Long id, String status) {
        return setStatus(id, status, null);
    }

    /**
     * Admin: any move (approve = in_review → published, return = in_review → draft, unpublish). Staff: between draft and
     * in_review only, and never on a published question (editing it sends it to review instead).
     */
    @Transactional
    public QuestionAdmin setStatus(Long id, String status, String note) {
        if (status == null) {
            throw new BadRequestException("status is required");
        }
        Question q = find(id);
        String from = q.getStatus();
        String to = norm(status);
        boolean admin = CurrentUser.isAdmin();
        if (!admin) {
            if (Question.STATUS_PUBLISHED.equals(to)) {
                throw AdminContentService.adminOnly("publish questions. Submit it for review instead");
            }
            if (Question.STATUS_PUBLISHED.equals(from)) {
                throw AdminContentService.adminOnly("take a published question off. Edit it instead: the edit goes to review");
            }
        }
        q = writer.setStatus(q, to);
        writer.flush();
        if (!from.equals(to)) {
            String action = Question.STATUS_PUBLISHED.equals(to) ? (Question.STATUS_IN_REVIEW.equals(from) ? "approve" : "publish")
                    : Question.STATUS_PUBLISHED.equals(from) ? "unpublish"
                    : admin && Question.STATUS_IN_REVIEW.equals(from) ? "return"
                    : Question.STATUS_IN_REVIEW.equals(to) ? "submit" : "status";
            String text = from + " → " + to + (note == null || note.isBlank() ? "" : " — " + note.trim());
            review.record(ContentChange.QUESTION, q.getId(), q.getCode(), action, text);
        }
        return view(q);
    }

    @Transactional
    public void deactivate(Long id) {
        Question q = find(id);
        if (!CurrentUser.isAdmin()) {
            throw AdminContentService.adminOnly("delete or switch off a question");
        }
        q.setActive(false);
        review.record(ContentChange.QUESTION, q.getId(), q.getCode(), "deactivate", null);
    }

    private static String norm(String status) {
        return status.trim().toLowerCase(Locale.ROOT);
    }

    private Question find(Long id) {
        return questionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Question " + id + " not found"));
    }

    private QuestionAdmin view(Question q) {
        List<OptionAdmin> options = optionRepository.findByQuestionIdAndDeletedAtIsNullOrderByPosition(q.getId()).stream()
                .map(o -> {
                    String key = o.getMediaAsset() == null ? null : o.getMediaAsset().getKey();
                    return new OptionAdmin(o.getId(), o.getPosition(), AdminContentService.texts(o, t -> o.shownText(t.getText())),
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
