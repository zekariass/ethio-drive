package com.habeshadrive.theorytest.module.support;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.storage.StorageService;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.support.domain.Issue;
import com.habeshadrive.theorytest.module.support.domain.IssueCategory;
import com.habeshadrive.theorytest.module.support.domain.IssueImage;
import com.habeshadrive.theorytest.module.support.domain.IssueNote;
import com.habeshadrive.theorytest.module.support.domain.IssueSeverity;
import com.habeshadrive.theorytest.module.support.domain.IssueSource;
import com.habeshadrive.theorytest.module.support.domain.IssueStatus;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.CreateIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.IssueDetail;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.Stats;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.SubmitIssueRequest;
import com.habeshadrive.theorytest.module.support.dto.IssueDtos.UpdateIssueRequest;
import com.habeshadrive.theorytest.module.support.repository.IssueImageRepository;
import com.habeshadrive.theorytest.module.support.repository.IssueNoteRepository;
import com.habeshadrive.theorytest.module.support.repository.IssueRepository;
import com.habeshadrive.theorytest.module.support.service.IssueService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class IssueServiceTest {

    private final IssueRepository issues = mock(IssueRepository.class);
    private final IssueNoteRepository notes = mock(IssueNoteRepository.class);
    private final QuestionRepository questions = mock(QuestionRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final IssueImageRepository images = mock(IssueImageRepository.class);
    private final StorageService storage = mock(StorageService.class);
    private final IssueService service = new IssueService(issues, notes, questions, users, images, storage);

    private final User admin = user("admin", "Admin");
    private final User coOwner = user("co_owner", "Co Owner");
    private final User entry = user("data_entry", "Entry");
    private final User other = user("data_entry", "Other");
    private final User learner = user("student", "Learner Name");
    private final List<IssueNote> saved = new ArrayList<>();

    @BeforeEach
    void stubs() {
        List<User> all = List.of(admin, coOwner, entry, other, learner);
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
    @DisplayName("Only an admin assigns: a co-owner does not, when logging or later")
    void onlyAdminAssigns() {
        assertThatThrownBy(() -> service.create(coOwner.getId(),
                new CreateIssueRequest("Broken", null, IssueCategory.OTHER, IssueSeverity.HIGH, null, other.getId())))
                .isInstanceOf(ForbiddenException.class);
        Issue issue = stored(coOwner, null, IssueStatus.NEW);
        assertThatThrownBy(() -> service.update(coOwner.getId(), 3L, change(null, null, other.getId().toString())))
                .isInstanceOf(ForbiddenException.class);
        assertThat(issue.getAssigneeId()).isNull();
        assertThat(service.get(coOwner.getId(), 3L).canAssign()).isFalse();
        assertThat(service.get(admin.getId(), 3L).canAssign()).isTrue();
    }

    @Test
    @DisplayName("Only an admin and the assigned person move the status, not the co-owner or whoever logged it")
    void whoMovesTheStatus() {
        Issue issue = stored(entry, other, IssueStatus.NEW);
        for (User u : List.of(coOwner, entry)) {
            assertThat(service.get(u.getId(), 3L).canChangeStatus()).isFalse();
            assertThatThrownBy(() -> service.update(u.getId(), 3L, change(null, IssueStatus.IN_PROGRESS, null)))
                    .isInstanceOf(ForbiddenException.class);
        }
        service.update(other.getId(), 3L, change(null, IssueStatus.IN_PROGRESS, null));
        service.update(admin.getId(), 3L, change(null, IssueStatus.CLOSED, null));
        assertThat(issue.getStatus()).isEqualTo(IssueStatus.CLOSED);

        Issue theirs = stored(entry, coOwner, IssueStatus.NEW);
        service.update(coOwner.getId(), 3L, change(null, IssueStatus.RESOLVED, null));
        assertThat(theirs.getStatus()).isEqualTo(IssueStatus.RESOLVED);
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

    // ------------------------------------------------------------ pictures

    private static byte[] picture(String format, int width, int height) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), format, out);
        return out.toByteArray();
    }

    /** A JPEG that says, the way a phone camera does, that it has to be turned. */
    private static byte[] turned(int width, int height, int orientation) throws IOException {
        byte[] jpeg = picture("jpg", width, height);
        byte[] exif = {(byte) 0xFF, (byte) 0xE1, 0, 34, 'E', 'x', 'i', 'f', 0, 0,
                'M', 'M', 0, 42, 0, 0, 0, 8, // big endian, first directory at 8
                0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte) orientation, 0, 0, 0, 0, 0, 0};
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(jpeg, 0, 2);
        out.write(exif);
        out.write(jpeg, 2, jpeg.length - 2);
        return out.toByteArray();
    }

    private IssueImage kept(Issue issue, User uploader, boolean byStaff) {
        IssueImage image = IssueImage.builder().id(9L).issueId(issue.getId()).storageKey("issues/3/a.jpg")
                .width(10).height(10).sizeBytes(100).uploadedBy(uploader == null ? null : uploader.getId())
                .byStaff(byStaff).build();
        when(images.findByIssueIdOrderByIdAsc(issue.getId())).thenReturn(List.of(image));
        when(images.findById(9L)).thenReturn(Optional.of(image));
        return image;
    }

    private IssueImage capturedImage() {
        ArgumentCaptor<IssueImage> captor = ArgumentCaptor.forClass(IssueImage.class);
        verify(images).save(captor.capture());
        return captor.getValue();
    }

    @Test
    @DisplayName("an uploaded picture is kept as a smaller JPEG under issues/, which is not public")
    void picturesAreRedrawn() throws IOException {
        service.submit(null, report(IssueSource.WEB, null, "see picture"), List.of(picture("png", 4000, 1000)));

        IssueImage image = capturedImage();
        assertThat(image.getStorageKey()).startsWith("issues/7/").endsWith(".jpg");
        assertThat(image.getWidth()).isEqualTo(2000);
        assertThat(image.getHeight()).isEqualTo(500);
        assertThat(image.isByStaff()).isFalse();
        ArgumentCaptor<byte[]> bytes = ArgumentCaptor.forClass(byte[].class);
        verify(storage).put(eq(image.getStorageKey()), bytes.capture(), eq("image/jpeg"));
        assertThat(ImageIO.getImageReaders(ImageIO.createImageInputStream(new ByteArrayInputStream(bytes.getValue())))
                .next().getFormatName()).isEqualToIgnoringCase("jpeg");
    }

    @Test
    @DisplayName("a phone photo is turned the way the camera held it, and the camera's notes are dropped")
    void pictureOrientation() throws IOException {
        service.submit(null, report(IssueSource.APP, null, "photo"), List.of(turned(300, 100, 6)));

        IssueImage image = capturedImage();
        assertThat(image.getWidth()).isEqualTo(100);
        assertThat(image.getHeight()).isEqualTo(300);
        ArgumentCaptor<byte[]> bytes = ArgumentCaptor.forClass(byte[].class);
        verify(storage).put(anyString(), bytes.capture(), anyString());
        assertThat(new String(bytes.getValue(), java.nio.charset.StandardCharsets.ISO_8859_1)).doesNotContain("Exif");
    }

    @Test
    @DisplayName("a file that is not a picture, or too many pictures, sends nothing")
    void badPictures() throws IOException {
        byte[] good = picture("png", 10, 10);
        assertThatThrownBy(() -> service.submit(null, report(IssueSource.WEB, null, "x"), List.of("<svg/>".getBytes())))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.submit(null, report(IssueSource.WEB, null, "x"), List.of(picture("gif", 10, 10))))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.submit(null, report(IssueSource.WEB, null, "x"), List.of(good, good, good, good)))
                .isInstanceOf(BadRequestException.class);
        verify(issues, never()).save(any());
        verify(storage, never()).put(anyString(), any(), anyString());
    }

    @Test
    @DisplayName("learners together can send only so many pictures a day; a report without one still goes")
    void dailyPictureLimit() throws IOException {
        when(images.countByByStaffFalseAndCreatedAtGreaterThanEqual(any())).thenReturn(200L);

        assertThatThrownBy(() -> service.submit(null, report(IssueSource.WEB, null, "x"), List.of(picture("png", 10, 10))))
                .isInstanceOf(BadRequestException.class);
        assertThat(service.submit(null, report(IssueSource.WEB, null, "x")).id()).isEqualTo(7L);
    }

    @Test
    @DisplayName("data entry don't see a learner's picture on a payment issue")
    void learnerPaymentPicturesAreHidden() {
        Issue issue = stored(learner, null, IssueStatus.NEW);
        issue.setCategory(IssueCategory.PAYMENT);
        kept(issue, learner, false);

        IssueDetail forEntry = service.get(entry.getId(), 3L);
        assertThat(forEntry.images()).isEmpty();
        assertThat(forEntry.hiddenImages()).isEqualTo(1);
        assertThatThrownBy(() -> service.pictureBytes(entry.getId(), 3L, 9L)).isInstanceOf(ResourceNotFoundException.class);

        when(storage.get("issues/3/a.jpg")).thenReturn(Optional.of(new byte[]{1}));
        assertThat(service.get(admin.getId(), 3L).images()).hasSize(1);
        assertThat(service.pictureBytes(admin.getId(), 3L, 9L)).containsExactly(1);

        issue.setCategory(IssueCategory.INCORRECT_ANSWER);
        assertThat(service.get(entry.getId(), 3L).images()).singleElement()
                .satisfies(p -> assertThat(p.uploadedBy()).isEqualTo("Reporter"));
    }

    @Test
    @DisplayName("staff add pictures, five at most; the uploader or an admin removes one")
    void staffPictures() throws IOException {
        Issue issue = stored(entry, null, IssueStatus.NEW);
        service.addPictures(other.getId(), 3L, List.of(picture("png", 10, 10)));
        assertThat(capturedImage().isByStaff()).isTrue();
        assertThat(saved).extracting(IssueNote::getBody).containsExactly("Picture added");

        when(images.countByIssueId(3L)).thenReturn(5L);
        assertThatThrownBy(() -> service.addPictures(admin.getId(), 3L, List.of(picture("png", 10, 10))))
                .isInstanceOf(BadRequestException.class);

        IssueImage image = kept(issue, other, true);
        assertThatThrownBy(() -> service.removePicture(entry.getId(), 3L, 9L)).isInstanceOf(ForbiddenException.class);
        service.removePicture(other.getId(), 3L, 9L);
        verify(images).delete(image);
        verify(storage).delete("issues/3/a.jpg");
        assertThatThrownBy(() -> service.addPictures(learner.getId(), 3L, List.of(picture("png", 10, 10))))
                .isInstanceOf(ForbiddenException.class);
    }
}
