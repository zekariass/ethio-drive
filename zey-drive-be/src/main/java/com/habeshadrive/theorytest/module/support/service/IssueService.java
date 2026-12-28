package com.habeshadrive.theorytest.module.support.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.i18n.TextResolver;
import com.habeshadrive.theorytest.module.content.domain.QuestionTranslation;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.support.domain.Issue;
import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueNote;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.AddNoteRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.CreateIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueDetail;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueRow;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Note;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Person;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.StaffCount;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Stats;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmitIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmittedIssue;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.UpdateIssueRequest;
import com.habeshadrive.theorytest.module.support.repository.IssueNoteRepository;
import com.habeshadrive.theorytest.module.support.repository.IssueRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The issue list. Who may do what, for the three staff roles:
 * <ul>
 *   <li>everyone logs issues, reads them all and adds notes;</li>
 *   <li>admins and co-owners triage: any field, the status and the assignee;</li>
 *   <li>data entry edit what they logged while it is open, and move the status of issues assigned to them.
 *       They don't see learners' names, phone numbers or email addresses.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class IssueService {

    static final List<String> STAFF_ROLES = List.of("admin", "co_owner", "data_entry");
    private static final int MAX_PAGE_SIZE = 100;
    private static final int TITLE_FROM_DESCRIPTION = 120;

    private final IssueRepository issueRepository;
    private final IssueNoteRepository noteRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;

    /** The filters of the list; a null or empty one is not applied. */
    public record Filter(List<IssueStatus> status, IssueSeverity severity, IssueCategory category, IssueSource source,
                         UUID reporterId, UUID assigneeId, String q, Instant from) {
    }

    // ------------------------------------------------------------ learners

    /** "Report a problem" from the website or the app; {@code userId} is null for a visitor. */
    @Transactional
    public SubmittedIssue submit(UUID userId, SubmitIssueRequest request) {
        User user = userId == null ? null : userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
        String description = request.description().trim();
        Issue issue = issueRepository.save(Issue.builder()
                .title(titleFrom(description))
                .description(description)
                .category(request.category())
                .source(request.source() == IssueSource.APP ? IssueSource.APP : IssueSource.WEB)
                .reporterId(user == null ? null : user.getId())
                .reporterRole(user == null ? null : user.getRole())
                .contact(blankToNull(request.contact()))
                // a question that is gone since the app downloaded it must not lose the report
                .questionId(request.questionId() != null && questionRepository.existsById(request.questionId())
                        ? request.questionId() : null)
                .page(blankToNull(request.page()))
                .appVersion(blankToNull(request.appVersion()))
                .platform(blankToNull(request.platform()))
                .language(blankToNull(request.language()))
                .build());
        log.info("Issue {} reported from {}", issue.getId(), issue.getSource());
        return new SubmittedIssue(issue.getId());
    }

    static String titleFrom(String description) {
        String line = description.strip().replaceAll("\\s+", " ");
        if (line.length() <= TITLE_FROM_DESCRIPTION) {
            return line;
        }
        int cut = TITLE_FROM_DESCRIPTION - 1;
        if (Character.isHighSurrogate(line.charAt(cut - 1))) {
            cut--;
        }
        return line.substring(0, cut).stripTrailing() + "…";
    }

    // ------------------------------------------------------------ staff

    public PageResponse<IssueRow> list(UUID actorId, Filter filter, int page, int size) {
        User actor = staff(actorId);
        Page<Issue> found = issueRepository.findAll(matching(filter), PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), MAX_PAGE_SIZE), Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        Map<UUID, User> people = people(found.getContent().stream()
                .flatMap(i -> Stream.of(i.getReporterId(), i.getAssigneeId())));
        return PageResponse.from(found.map(i -> row(i, people, actor)));
    }

    private static Specification<Issue> matching(Filter f) {
        return (root, query, cb) -> {
            List<Predicate> all = new ArrayList<>();
            if (f.status() != null && !f.status().isEmpty()) {
                all.add(root.get("status").in(f.status()));
            }
            if (f.severity() != null) {
                all.add(cb.equal(root.get("severity"), f.severity()));
            }
            if (f.category() != null) {
                all.add(cb.equal(root.get("category"), f.category()));
            }
            if (f.source() != null) {
                all.add(cb.equal(root.get("source"), f.source()));
            }
            if (f.reporterId() != null) {
                all.add(cb.equal(root.get("reporterId"), f.reporterId()));
            }
            if (f.assigneeId() != null) {
                all.add(cb.equal(root.get("assigneeId"), f.assigneeId()));
            }
            if (f.from() != null) {
                all.add(cb.greaterThanOrEqualTo(root.get("createdAt"), f.from()));
            }
            String q = f.q() == null ? "" : f.q().trim();
            if (!q.isEmpty()) {
                String like = "%" + q.toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                List<Predicate> any = new ArrayList<>();
                any.add(cb.like(cb.lower(root.get("title")), like, '\\'));
                any.add(cb.like(cb.lower(root.get("description")), like, '\\'));
                if (q.matches("#?\\d{1,18}")) {
                    any.add(cb.equal(root.get("id"), Long.parseLong(q.replace("#", ""))));
                }
                all.add(cb.or(any.toArray(Predicate[]::new)));
            }
            return cb.and(all.toArray(Predicate[]::new));
        };
    }

    public IssueDetail get(UUID actorId, Long id) {
        return detail(find(id), staff(actorId));
    }

    @Transactional
    public IssueDetail create(UUID actorId, CreateIssueRequest request) {
        User actor = staff(actorId);
        if (request.assigneeId() != null) {
            if (!triages(actor)) {
                throw new ForbiddenException("Only an admin or a co-owner can assign an issue.");
            }
            assignee(request.assigneeId());
        }
        if (request.questionId() != null && !questionRepository.existsById(request.questionId())) {
            throw new BadRequestException("There is no question with the number " + request.questionId() + ".");
        }
        Issue issue = issueRepository.save(Issue.builder()
                .title(request.title().trim())
                .description(request.description() == null ? "" : request.description().trim())
                .category(request.category())
                .severity(request.severity())
                .source(IssueSource.BACKOFFICE)
                .reporterId(actor.getId())
                .reporterRole(actor.getRole())
                .assigneeId(request.assigneeId())
                .questionId(request.questionId())
                .build());
        log.info("Staff {} logged issue {}", actorId, issue.getId());
        return detail(issue, actor);
    }

    @Transactional
    public IssueDetail update(UUID actorId, Long id, UpdateIssueRequest request) {
        User actor = staff(actorId);
        Issue issue = find(id);
        boolean triage = triages(actor);
        boolean edits = request.title() != null || request.description() != null
                || request.category() != null || request.severity() != null;
        if (edits && !canEdit(issue, actor)) {
            throw new ForbiddenException("You can change only issues you logged, while they are open.");
        }
        if (request.status() != null && !canChangeStatus(issue, actor)) {
            throw new ForbiddenException("You can change the status of issues assigned to you only.");
        }
        if (request.assigneeId() != null && !triage) {
            throw new ForbiddenException("Only an admin or a co-owner can assign an issue.");
        }

        List<String> changes = new ArrayList<>();
        if (request.title() != null && !request.title().isBlank() && !request.title().trim().equals(issue.getTitle())) {
            issue.setTitle(request.title().trim());
            changes.add("Title changed");
        }
        if (request.description() != null && !request.description().trim().equals(issue.getDescription())) {
            issue.setDescription(request.description().trim());
            changes.add("Description changed");
        }
        if (request.category() != null && request.category() != issue.getCategory()) {
            changes.add("Category: " + words(issue.getCategory()) + " → " + words(request.category()));
            issue.setCategory(request.category());
        }
        if (request.severity() != null && request.severity() != issue.getSeverity()) {
            changes.add("Severity: " + words(issue.getSeverity()) + " → " + words(request.severity()));
            issue.setSeverity(request.severity());
        }
        if (request.assigneeId() != null) {
            User next = request.assigneeId().isBlank() ? null : assignee(uuid(request.assigneeId()));
            UUID nextId = next == null ? null : next.getId();
            if (!Objects.equals(nextId, issue.getAssigneeId())) {
                changes.add(next == null ? "Unassigned" : "Assigned to " + displayName(next));
                issue.setAssigneeId(nextId);
            }
        }
        if (request.status() != null && request.status() != issue.getStatus()) {
            changes.add("Status: " + words(issue.getStatus()) + " → " + words(request.status()));
            if (request.status().isOpen()) {
                issue.setResolvedAt(null);
                issue.setResolvedBy(null);
            } else if (issue.getStatus().isOpen()) {
                issue.setResolvedAt(Instant.now());
                issue.setResolvedBy(actorId);
            }
            issue.setStatus(request.status());
        }

        if (!changes.isEmpty()) {
            issueRepository.saveAndFlush(issue); // flushed so the reply carries the new updated time
            noteRepository.save(IssueNote.builder().issueId(id).authorId(actorId).change(true)
                    .body(String.join("\n", changes)).build());
        }
        return detail(issue, actor);
    }

    @Transactional
    public IssueDetail addNote(UUID actorId, Long id, AddNoteRequest request) {
        User actor = staff(actorId);
        Issue issue = find(id);
        noteRepository.save(IssueNote.builder().issueId(id).authorId(actorId).change(false)
                .body(request.body().trim()).build());
        return detail(issue, actor);
    }

    /** The staff accounts: who can be assigned, and the names in the filters. */
    public List<Person> staffList(UUID actorId) {
        staff(actorId);
        return userRepository.findByRoleInAndDeletedAtIsNull(STAFF_ROLES).stream()
                .filter(u -> !u.isDeactivated())
                .map(u -> new Person(u.getId(), displayName(u), u.getRole(), null, null))
                .sorted((a, b) -> a.name().compareToIgnoreCase(b.name()))
                .toList();
    }

    /** Counts of the issues logged since {@code from} (all of them when null). */
    public Stats stats(UUID actorId, Instant from) {
        staff(actorId);
        List<IssueRepository.Facts> facts = issueRepository.findByCreatedAtGreaterThanEqual(from == null ? Instant.EPOCH : from);

        Map<UUID, long[]> perStaff = new LinkedHashMap<>(); // logged, logged open, assigned open, resolved
        userRepository.findByRoleInAndDeletedAtIsNull(STAFF_ROLES).forEach(u -> perStaff.put(u.getId(), new long[4]));
        Function<UUID, long[]> counts = id -> perStaff.computeIfAbsent(id, k -> new long[4]);
        for (IssueRepository.Facts f : facts) {
            boolean open = f.getStatus().isOpen();
            if (f.getReporterRole() != null && f.getReporterId() != null && STAFF_ROLES.contains(f.getReporterRole())) {
                long[] c = counts.apply(f.getReporterId());
                c[0]++;
                if (open) {
                    c[1]++;
                }
            }
            if (open && f.getAssigneeId() != null) {
                counts.apply(f.getAssigneeId())[2]++;
            }
            if (!open && f.getResolvedBy() != null) {
                counts.apply(f.getResolvedBy())[3]++;
            }
        }
        Map<UUID, User> people = people(perStaff.keySet().stream());
        List<StaffCount> staff = perStaff.entrySet().stream().map(e -> {
            User u = people.get(e.getKey());
            long[] c = e.getValue();
            return new StaffCount(e.getKey(), u == null ? "Deleted account" : displayName(u),
                    u == null ? null : u.getRole(), c[0], c[1], c[2], c[3]);
        }).sorted((a, b) -> a.logged() != b.logged() ? Long.compare(b.logged(), a.logged())
                : a.name().compareToIgnoreCase(b.name())).toList();

        Map<IssueStatus, Long> byStatus = new EnumMap<>(IssueStatus.class);
        facts.forEach(f -> byStatus.merge(f.getStatus(), 1L, Long::sum));
        return new Stats(facts.size(), byStatus,
                crossed(facts, IssueRepository.Facts::getSeverity),
                crossed(facts, IssueRepository.Facts::getCategory),
                crossed(facts, IssueRepository.Facts::getSource),
                staff);
    }

    private static <K> Map<K, Map<IssueStatus, Long>> crossed(List<IssueRepository.Facts> facts, Function<IssueRepository.Facts, K> key) {
        Map<K, Map<IssueStatus, Long>> out = new HashMap<>();
        facts.forEach(f -> out.computeIfAbsent(key.apply(f), k -> new EnumMap<>(IssueStatus.class))
                .merge(f.getStatus(), 1L, Long::sum));
        return out;
    }

    // ------------------------------------------------------------ helpers

    private Issue find(Long id) {
        return issueRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Issue", "id", id));
    }

    private User staff(UUID id) {
        return userRepository.findByIdAndDeletedAtIsNull(id)
                .filter(u -> STAFF_ROLES.contains(u.getRole()))
                .orElseThrow(() -> new ForbiddenException("Only staff can work with issues."));
    }

    private User assignee(UUID id) {
        return userRepository.findByIdAndDeletedAtIsNull(id)
                .filter(u -> STAFF_ROLES.contains(u.getRole()) && !u.isDeactivated())
                .orElseThrow(() -> new BadRequestException("Issues can be assigned to active staff only."));
    }

    private static UUID uuid(String s) {
        try {
            return UUID.fromString(s);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Not a staff id: " + s);
        }
    }

    private static boolean triages(User actor) {
        return "admin".equals(actor.getRole()) || "co_owner".equals(actor.getRole());
    }

    private static boolean canEdit(Issue issue, User actor) {
        return triages(actor) || (actor.getId().equals(issue.getReporterId()) && issue.getStatus().isOpen());
    }

    private static boolean canChangeStatus(Issue issue, User actor) {
        return triages(actor) || actor.getId().equals(issue.getAssigneeId());
    }

    private Map<UUID, User> people(Stream<UUID> ids) {
        List<UUID> wanted = ids.filter(Objects::nonNull).distinct().toList();
        return wanted.isEmpty() ? Map.of()
                : userRepository.findAllById(wanted).stream().collect(Collectors.toMap(User::getId, Function.identity()));
    }

    /** Name, else email, else the end of the phone number: a whole number is contact detail, not a name. */
    static String displayName(User u) {
        String phone = u.getPhoneNumber();
        return Stream.of(u.getFullName(), u.getEmail())
                .filter(s -> s != null && !s.isBlank()).findFirst()
                .orElse(phone == null || phone.length() < 4 ? "No name" : "Phone …" + phone.substring(phone.length() - 4));
    }

    /** Null without an id. Learners' details reach admins and co-owners only; a deleted account shows none. */
    private static Person person(UUID id, String role, Map<UUID, User> people, User actor) {
        if (id == null) {
            return null;
        }
        User u = people.get(id);
        if (u == null || u.getDeletedAt() != null) {
            return new Person(id, "Deleted account", role, null, null);
        }
        boolean isStaff = STAFF_ROLES.contains(u.getRole());
        if (!isStaff && !triages(actor)) {
            return new Person(id, "Learner", role, null, null);
        }
        boolean contact = triages(actor);
        return new Person(id, displayName(u), role, contact ? u.getPhoneNumber() : null, contact ? u.getEmail() : null);
    }

    private static IssueRow row(Issue i, Map<UUID, User> people, User actor) {
        User assignee = i.getAssigneeId() == null ? null : people.get(i.getAssigneeId());
        return new IssueRow(i.getId(), i.getTitle(), i.getCategory(), i.getSeverity(), i.getStatus(), i.getSource(),
                person(i.getReporterId(), i.getReporterRole(), people, actor),
                person(i.getAssigneeId(), assignee == null ? null : assignee.getRole(), people, actor),
                i.getCreatedAt(), i.getUpdatedAt());
    }

    private IssueDetail detail(Issue issue, User actor) {
        List<IssueNote> notes = noteRepository.findByIssueIdOrderByIdAsc(issue.getId());
        Map<UUID, User> people = people(Stream.concat(
                Stream.of(issue.getReporterId(), issue.getAssigneeId(), issue.getResolvedBy()),
                notes.stream().map(IssueNote::getAuthorId)));
        Function<UUID, String> name = id -> {
            User u = people.get(id);
            return u == null ? "Deleted account" : displayName(u);
        };
        String questionText = issue.getQuestionId() == null ? null
                : questionRepository.findById(issue.getQuestionId())
                        .map(q -> TextResolver.source(q.getTranslations(), QuestionTranslation::getQuestionText))
                        .orElse(null);
        return new IssueDetail(row(issue, people, actor), issue.getDescription(),
                triages(actor) ? issue.getContact() : null,
                issue.getQuestionId(), questionText,
                issue.getPage(), issue.getAppVersion(), issue.getPlatform(), issue.getLanguage(),
                issue.getResolvedBy() == null ? null : name.apply(issue.getResolvedBy()), issue.getResolvedAt(),
                notes.stream().map(n -> new Note(n.getId(), n.isChange(), n.getBody(), name.apply(n.getAuthorId()), n.getCreatedAt())).toList(),
                triages(actor), canEdit(issue, actor), canChangeStatus(issue, actor));
    }

    private static String words(Enum<?> e) {
        String s = e.name().replace('_', ' ').toLowerCase(Locale.ROOT);
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
