package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.util.CurrentUser;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.ContentChangeView;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.ReviewSummary;
import com.habeshadrive.theorytest.module.content.domain.ContentChange;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.domain.TrafficSign;
import com.habeshadrive.theorytest.module.content.repository.ContentChangeRepository;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.content.repository.TrafficSignRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The content change log and the admin review queue.
 * <ul>
 *   <li>Every back-office content write is recorded (who, what, when).</li>
 *   <li>Questions from content staff wait in status in_review until an admin approves or returns them.</li>
 *   <li>New signs from a co-owner stay hidden until an admin approves them or sends them back.</li>
 *   <li>Edits by content staff that go live at once (book sections, signs) are flagged needs_review until an admin
 *       marks them checked.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class ContentReviewService {

    /** Entity types whose staff edits go live at once and so need an admin's check afterwards. */
    private static final Set<String> CHECK_AFTER = Set.of(ContentChange.SECTION, ContentChange.SIGN);

    private final ContentChangeRepository changeRepository;
    private final QuestionRepository questionRepository;
    private final TrafficSignRepository signRepository;
    private final UserRepository userRepository;

    /** Records a change by the current user. Staff edits to live sections and signs are flagged for an admin. */
    @Transactional
    public ContentChange record(String entityType, Long entityId, String label, String action, String summary) {
        return save(entityType, entityId, label, action, summary,
                !CurrentUser.isAdmin() && CHECK_AFTER.contains(entityType));
    }

    /** Records a change to an item learners cannot see yet: an admin approves the item itself, not this change. */
    @Transactional
    public ContentChange recordHidden(String entityType, Long entityId, String label, String action, String summary) {
        return save(entityType, entityId, label, action, summary, false);
    }

    private ContentChange save(String entityType, Long entityId, String label, String action, String summary,
                               boolean needsReview) {
        ContentChange c = ContentChange.builder()
                .entityType(entityType).entityId(entityId).entityLabel(cut(label, 200)).action(action)
                .summary(cut(summary, 1000)).changedBy(CurrentUser.idOrNull()).changedByRole(CurrentUser.roleOrNull())
                .changedAt(Instant.now())
                .needsReview(needsReview)
                .build();
        return changeRepository.save(c);
    }

    /** Item types a content import writes, as the change log names them. */
    public static final List<String> IMPORTED_TYPES = List.of(ContentChange.QUESTION, ContentChange.SECTION,
            ContentChange.TOPIC, ContentChange.BOOK, ContentChange.SIGN_CATEGORY, ContentChange.SIGN, ContentChange.MEDIA);

    /**
     * Items whose current version was made in the back office, not by the files: per type, keyed by code (section
     * number, media key; the log's label), the item's newest change when that is a back-office write and not an
     * import that replaced it. An item stays here until an import replaces it, also after an import that kept it.
     */
    @Transactional(readOnly = true)
    public Map<String, Map<String, ContentChangeView>> backofficeVersions() {
        Map<String, Map<String, ContentChange>> newest = new HashMap<>();
        for (ContentChange c : changeRepository.findByEntityTypeInOrderByChangedAtDescIdDesc(IMPORTED_TYPES)) {
            if (c.getEntityLabel() != null) {
                newest.computeIfAbsent(c.getEntityType(), k -> new HashMap<>()).putIfAbsent(c.getEntityLabel(), c);
            }
        }
        List<ContentChange> open = newest.values().stream().flatMap(m -> m.values().stream())
                .filter(c -> !ContentChange.ACTION_IMPORT_REPLACE.equals(c.getAction()))
                .toList();
        Map<UUID, String> names = names(open);
        Map<String, Map<String, ContentChangeView>> out = new HashMap<>();
        for (ContentChange c : open) {
            out.computeIfAbsent(c.getEntityType(), k -> new HashMap<>()).put(c.getEntityLabel(), view(c, names));
        }
        return out;
    }

    /**
     * Logs a content import, or one item it overwrote ({@link ContentChange#ACTION_IMPORT_REPLACE}). Never flagged
     * for review: imports are run by an admin or on the server.
     */
    @Transactional
    public void recordImport(String entityType, Long entityId, String label, String action, String summary) {
        changeRepository.save(ContentChange.builder()
                .entityType(entityType).entityId(entityId).entityLabel(cut(label, 200)).action(action)
                .summary(cut(summary, 1000)).changedBy(CurrentUser.idOrNull()).changedByRole(CurrentUser.roleOrNull())
                .changedAt(Instant.now())
                .needsReview(false)
                .build());
    }

    @Transactional(readOnly = true)
    public ReviewSummary summary() {
        long questions = questionRepository.countByStatusAndActiveTrueAndDeletedAtIsNull(Question.STATUS_IN_REVIEW);
        long changes = changeRepository.countByNeedsReviewTrueAndReviewedAtIsNull();
        long signs = signRepository.countByApprovalAndDeletedAtIsNull(TrafficSign.APPROVAL_WAITING);
        return new ReviewSummary(questions, signs, changes, questions + signs + changes);
    }

    /** pending=true: staff edits still to check; otherwise the whole log, newest first (optionally one entity type). */
    @Transactional(readOnly = true)
    public PageResponse<ContentChangeView> changes(boolean pending, String entityType, int page, int size) {
        PageRequest pr = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100));
        Page<ContentChange> p = pending ? changeRepository.findByNeedsReviewTrueAndReviewedAtIsNullOrderByChangedAtDesc(pr)
                : entityType == null || entityType.isBlank() ? changeRepository.findAllByOrderByChangedAtDesc(pr)
                : changeRepository.findByEntityTypeOrderByChangedAtDesc(entityType.trim(), pr);
        Map<UUID, String> names = names(p.getContent());
        return PageResponse.from(p.map(c -> view(c, names)));
    }

    /** The last 20 changes of one item, newest first (shown in its editor to both roles). */
    @Transactional(readOnly = true)
    public List<ContentChangeView> history(String entityType, Long entityId) {
        if (entityType == null || entityType.isBlank() || entityId == null) {
            throw new BadRequestException("entityType and entityId are required");
        }
        List<ContentChange> list = changeRepository.findTop20ByEntityTypeAndEntityIdOrderByChangedAtDesc(entityType.trim(), entityId);
        Map<UUID, String> names = names(list);
        return list.stream().map(c -> view(c, names)).toList();
    }

    /** Marks staff edits as checked by the current admin. Returns how many were still open. */
    @Transactional
    public int markChecked(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            throw new BadRequestException("ids are required");
        }
        UUID admin = CurrentUser.idOrNull();
        Instant now = Instant.now();
        int n = 0;
        for (ContentChange c : changeRepository.findAllById(ids)) {
            if (Boolean.TRUE.equals(c.getNeedsReview()) && c.getReviewedAt() == null) {
                c.setReviewedAt(now);
                c.setReviewedBy(admin);
                n++;
            }
        }
        return n;
    }

    /** When an admin edits an item, earlier staff edits to it count as checked: the admin has seen the current text. */
    @Transactional
    public void markItemChecked(String entityType, Long entityId) {
        if (!CurrentUser.isAdmin() || entityId == null) {
            return;
        }
        UUID admin = CurrentUser.idOrNull();
        Instant now = Instant.now();
        changeRepository.findByEntityTypeAndEntityIdAndNeedsReviewTrueAndReviewedAtIsNull(entityType, entityId).forEach(c -> {
            c.setReviewedAt(now);
            c.setReviewedBy(admin);
        });
    }

    private Map<UUID, String> names(Collection<ContentChange> changes) {
        Set<UUID> ids = new HashSet<>();
        for (ContentChange c : changes) {
            if (c.getChangedBy() != null) {
                ids.add(c.getChangedBy());
            }
            if (c.getReviewedBy() != null) {
                ids.add(c.getReviewedBy());
            }
        }
        if (ids.isEmpty()) {
            return Map.of();
        }
        return userRepository.findAllById(ids).stream().collect(Collectors.toMap(User::getId, ContentReviewService::label,
                (a, b) -> a));
    }

    private static String label(User u) {
        if (u.getFullName() != null && !u.getFullName().isBlank()) {
            return u.getFullName();
        }
        return u.getEmail() != null ? u.getEmail() : u.getPhoneNumber();
    }

    private static ContentChangeView view(ContentChange c, Map<UUID, String> names) {
        Function<UUID, String> name = id -> id == null ? null : names.getOrDefault(id, "deleted user");
        return ContentChangeView.builder().id(c.getId()).entityType(c.getEntityType()).entityId(c.getEntityId())
                .entityLabel(c.getEntityLabel()).action(c.getAction()).summary(c.getSummary())
                .changedBy(name.apply(c.getChangedBy())).changedByRole(c.getChangedByRole()).changedAt(c.getChangedAt())
                .needsReview(c.getNeedsReview()).reviewedBy(name.apply(c.getReviewedBy())).reviewedAt(c.getReviewedAt())
                .build();
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }
}
