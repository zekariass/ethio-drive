package com.habeshadrive.theorytest.module.support;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.support.domain.Issue;
import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueNote;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.CreateIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueDetail;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Stats;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmitIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.UpdateIssueRequest;
import com.habeshadrive.theorytest.module.support.repository.IssueNoteRepository;
import com.habeshadrive.theorytest.module.support.repository.IssueRepository;
import com.habeshadrive.theorytest.module.support.service.IssueService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class IssueServiceTest {

    private final IssueRepository issues = mock(IssueRepository.class);
    private final IssueNoteRepository notes = mock(IssueNoteRepository.class);
    private final QuestionRepository questions = mock(QuestionRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final IssueService service = new IssueService(issues, notes, questions, users);

    private final User admin = user("admin", "Admin");
    private final User entry = user("data_entry", "Entry");
    private final User other = user("data_entry", "Other");
    private final User learner = user("student", "Learner Name");
    private final List<IssueNote> saved = new ArrayList<>();

    @BeforeEach
    void stubs() {
        List<User> all = List.of(admin, entry, other, learner);
        for (User u : all) {
            when(users.findByIdAndDeletedAtIsNull(u.getId())).thenReturn(Optional.of(u));
        }
        when(users.findAllById(any())).thenReturn(all);
        when(users.findByRoleInAndDeletedAtIsNull(any())).thenReturn(List.of(admin, entry, other));
        when(issues.save(any())).thenAnswer(i -> {
            Issue issue = i.getArgument(0);
            if (issue.getId() == null) {
                issue.setId(7L);
            }
            return issue;
        });
        when(notes.save(any())).thenAnswer(i -> {
            saved.add(i.getArgument(0));
            return i.getArgument(0);
        });
    }

    private static User user(String role, String name) {
        User u = User.builder().fullName(name).role(role).phoneNumber("+251900000000").email(name.replace(' ', '.') + "@x.et").build();
        u.setId(UUID.randomUUID());
        return u;
    }

    private Issue stored(User reporter, User assignee, IssueStatus status) {
        Issue issue = Issue.builder().id(3L).title("t").description("d").category(IssueCategory.OTHER)
                .severity(IssueSeverity.MEDIUM).status(status).source(IssueSource.BACKOFFICE)
                .reporterId(reporter.getId()).reporterRole(reporter.getRole())
                .assigneeId(assignee == null ? null : assignee.getId()).contact("0911000000").build();
        when(issues.findById(3L)).thenReturn(Optional.of(issue));
        return issue;
    }

    private static UpdateIssueRequest change(IssueSeverity severity, IssueStatus status, String assigneeId) {
        return new UpdateIssueRequest(null, null, null, severity, status, assigneeId);
    }

    private static SubmitIssueRequest report(IssueSource source, Long questionId, String description) {
        return new SubmitIssueRequest(IssueCategory.INCORRECT_ANSWER, description, source, questionId, " ", null, null, null, "am");
    }

    private Issue captured() {
        ArgumentCaptor<Issue> captor = ArgumentCaptor.forClass(Issue.class);
        verify(issues).save(captor.capture());
        return captor.getValue();
    }

    @Test
    @DisplayName("A visitor's report has no reporter, is new and medium, and keeps no blank contact")
    void visitorReport() {
        when(questions.existsById(5L)).thenReturn(true);
        assertThat(service.submit(null, report(IssueSource.WEB, 5L, "  The answer\nis wrong  ")).id()).isEqualTo(7L);
        Issue issue = captured();
        assertThat(issue.getReporterId()).isNull();
        assertThat(issue.getReporterRole()).isNull();
        assertThat(issue.getContact()).isNull();
        assertThat(issue.getQuestionId()).isEqualTo(5L);
        assertThat(issue.getTitle()).isEqualTo("The answer is wrong");
        assertThat(issue.getStatus()).isEqualTo(IssueStatus.NEW);
        assertThat(issue.getSeverity()).isEqualTo(IssueSeverity.MEDIUM);
    }

    @Test
    @DisplayName("A learner cannot pose as the back office, and a vanished question does not lose the report")
    void sourceAndQuestionAreNotTrusted() {
        service.submit(learner.getId(), report(IssueSource.BACKOFFICE, 99L, "x".repeat(400)));
        Issue issue = captured();
        assertThat(issue.getSource()).isEqualTo(IssueSource.WEB);
        assertThat(issue.getReporterId()).isEqualTo(learner.getId());
        assertThat(issue.getReporterRole()).isEqualTo("student");
        assertThat(issue.getQuestionId()).isNull();
        assertThat(issue.getTitle()).hasSize(120).endsWith("…");
    }

    @Test
    @DisplayName("Learners have no access to the list")
    void learnersAreNotStaff() {
        assertThatThrownBy(() -> service.staffList(learner.getId())).isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("Data entry log issues but assign nobody")
    void dataEntryCreate() {
        IssueDetail d = service.create(entry.getId(), new CreateIssueRequest("Broken", null, IssueCategory.OTHER, IssueSeverity.HIGH, null, null));
        assertThat(d.issue().source()).isEqualTo(IssueSource.BACKOFFICE);
        assertThat(d.issue().reporter().name()).isEqualTo("Entry");
        assertThatThrownBy(() -> service.create(entry.getId(),
                new CreateIssueRequest("Broken", null, IssueCategory.OTHER, IssueSeverity.HIGH, null, other.getId())))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("Data entry edit their own open issue, not its status unless it is theirs to work on")
    void dataEntryOwnIssue() {
        stored(entry, null, IssueStatus.NEW);
        service.update(entry.getId(), 3L, change(IssueSeverity.HIGH, null, null));
        assertThat(saved).singleElement().satisfies(n -> assertThat(n.getBody()).isEqualTo("Severity: Medium → High"));
        assertThatThrownBy(() -> service.update(entry.getId(), 3L, change(null, IssueStatus.CLOSED, null)))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.update(other.getId(), 3L, change(IssueSeverity.LOW, null, null)))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("Data entry cannot edit their issue once it is resolved")
    void dataEntryClosedIssue() {
        stored(entry, null, IssueStatus.RESOLVED);
        assertThatThrownBy(() -> service.update(entry.getId(), 3L, change(IssueSeverity.LOW, null, null)))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("The assignee resolves it; reopening clears who resolved it")
    void assigneeResolves() {
        Issue issue = stored(admin, entry, IssueStatus.IN_PROGRESS);
        service.update(entry.getId(), 3L, change(null, IssueStatus.RESOLVED, null));
        assertThat(issue.getResolvedBy()).isEqualTo(entry.getId());
        assertThat(issue.getResolvedAt()).isNotNull();
        service.update(admin.getId(), 3L, change(null, IssueStatus.NEW, null));
        assertThat(issue.getResolvedBy()).isNull();
        assertThat(issue.getResolvedAt()).isNull();
    }

    @Test
    @DisplayName("Only active staff can be assigned, and an empty id takes the assignee off")
    void assigning() {
        Issue issue = stored(entry, null, IssueStatus.NEW);
        assertThatThrownBy(() -> service.update(admin.getId(), 3L, change(null, null, learner.getId().toString())))
                .isInstanceOf(BadRequestException.class);
        service.update(admin.getId(), 3L, change(null, null, other.getId().toString()));
        assertThat(issue.getAssigneeId()).isEqualTo(other.getId());
        service.update(admin.getId(), 3L, change(null, null, ""));
        assertThat(issue.getAssigneeId()).isNull();
        assertThat(saved).extracting(IssueNote::getBody).containsExactly("Assigned to Other", "Unassigned");
    }

    @Test
    @DisplayName("Learners' details reach admins only")
    void learnerDetailsHidden() {
        stored(learner, null, IssueStatus.NEW);
        IssueDetail seenByEntry = service.get(entry.getId(), 3L);
        assertThat(seenByEntry.contact()).isNull();
        assertThat(seenByEntry.issue().reporter().name()).isEqualTo("Learner");
        assertThat(seenByEntry.issue().reporter().phone()).isNull();
        assertThat(seenByEntry.issue().reporter().email()).isNull();
        IssueDetail seenByAdmin = service.get(admin.getId(), 3L);
        assertThat(seenByAdmin.contact()).isEqualTo("0911000000");
        assertThat(seenByAdmin.issue().reporter().name()).isEqualTo("Learner Name");
        assertThat(seenByAdmin.issue().reporter().phone()).isEqualTo("+251900000000");
    }

    @Test
    @DisplayName("The summary counts by status, severity and staff member")
    void stats() {
        List<IssueRepository.Facts> facts = List.of(
                fact(IssueStatus.NEW, IssueSeverity.HIGH, entry, entry.getRole(), other, null),
                fact(IssueStatus.RESOLVED, IssueSeverity.HIGH, entry, entry.getRole(), other, admin),
                fact(IssueStatus.NEW, IssueSeverity.LOW, learner, "student", null, null),
                fact(IssueStatus.CLOSED, IssueSeverity.LOW, learner, null, null, null)); // from before the issue list
        when(issues.findByCreatedAtGreaterThanEqual(any())).thenReturn(facts);
        Stats s = service.stats(admin.getId(), null);
        assertThat(s.total()).isEqualTo(4);
        assertThat(s.byStatus()).containsEntry(IssueStatus.NEW, 2L).containsEntry(IssueStatus.RESOLVED, 1L);
        assertThat(s.bySeverity().get(IssueSeverity.HIGH)).containsEntry(IssueStatus.NEW, 1L).containsEntry(IssueStatus.RESOLVED, 1L);
        assertThat(s.staff()).extracting(c -> c.name() + " " + c.logged() + " " + c.loggedOpen() + " " + c.assignedOpen() + " " + c.resolved())
                .containsExactly("Entry 2 1 0 0", "Admin 0 0 0 1", "Other 0 0 1 0");
    }

    private static IssueRepository.Facts fact(IssueStatus status, IssueSeverity severity, User reporter, String role,
                                              User assignee, User resolvedBy) {
        IssueRepository.Facts f = mock(IssueRepository.Facts.class);
        when(f.getStatus()).thenReturn(status);
        when(f.getSeverity()).thenReturn(severity);
        when(f.getCategory()).thenReturn(IssueCategory.OTHER);
        when(f.getSource()).thenReturn(IssueSource.APP);
        when(f.getReporterId()).thenReturn(reporter.getId());
        when(f.getReporterRole()).thenReturn(role);
        when(f.getAssigneeId()).thenReturn(assignee == null ? null : assignee.getId());
        when(f.getResolvedBy()).thenReturn(resolvedBy == null ? null : resolvedBy.getId());
        return f;
    }
}
