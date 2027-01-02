package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ForbiddenException;
import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.SignApprovalRequest;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.QuestionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.SectionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.SignDraft;
import com.habeshadrive.theorytest.module.content.service.ContentSettingsService;
import com.habeshadrive.theorytest.module.content.service.ContentWriter;
import com.habeshadrive.theorytest.module.content.service.MediaService;
import com.habeshadrive.theorytest.module.contentpack.service.ContentReleaseService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** What content staff (DATA_ENTRY) may and may not do in the content services; admins keep every power. */
@ExtendWith(MockitoExtension.class)
class ContentStaffRulesTest {

    @Mock private ContentWriter writer;
    @Mock private QuestionRepository questionRepository;
    @Mock private OptionRepository optionRepository;
    @Mock private ExplanationRepository explanationRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private MediaService mediaService;
    @Mock private ContentReleaseService releaseService;
    @Mock private ContentReviewService review;
    @InjectMocks private AdminQuestionContentService questions;

    @Mock private BookRepository bookRepository;
    @Mock private BookSectionRepository sectionRepository;
    @Mock private TrafficSignCategoryRepository signCategoryRepository;
    @Mock private TrafficSignRepository signRepository;
    @Mock private MediaAssetRepository mediaAssetRepository;
    @Mock private ContentSettingsService settings;
    private AdminContentService content;

    private Question question;
    private BookSection section;
    private TrafficSign sign;

    @BeforeEach
    void setUp() {
        content = new AdminContentService(writer, categoryRepository, bookRepository, sectionRepository, questionRepository,
                signCategoryRepository, signRepository, mediaAssetRepository, mediaService, settings, review);
        question = Question.builder().id(7L).code("q-1").category(Category.builder().id(1L).code("t").build())
                .translations(new LinkedHashSet<>()).sections(new LinkedHashSet<>()).active(true).build();
        lenient().when(questionRepository.findByIdAndDeletedAtIsNull(7L)).thenReturn(Optional.of(question));
        lenient().when(writer.upsertQuestion(any(), any(), anyBoolean())).thenAnswer(i -> {
            QuestionDraft d = i.getArgument(0);
            Question q = i.getArgument(1) == null ? question : i.getArgument(1);
            q.setStatus(d.getStatus() == null ? q.getStatus() : d.getStatus());
            return q;
        });
        lenient().when(writer.setStatus(any(), anyString())).thenAnswer(i -> {
            Question q = i.getArgument(0);
            q.setStatus(i.getArgument(1));
            return q;
        });

        Book book = Book.builder().id(1L).code("ch1").number("1").build();
        section = BookSection.builder().id(11L).book(book).number("1.2").isFree(null).build();
        lenient().when(sectionRepository.findById(11L)).thenReturn(Optional.of(section));
        lenient().when(writer.upsertSection(any(), any(), anyBoolean())).thenAnswer(i -> i.getArgument(1));

        sign = TrafficSign.builder().id(21L).code("w-01").category(TrafficSignCategory.builder().id(3L).code("warning").build())
                .section(section).build();
        lenient().when(signRepository.findByIdAndDeletedAtIsNull(21L)).thenReturn(Optional.of(sign));
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    private static void as(String... roles) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "staff", null, Arrays.stream(roles).map(r -> new SimpleGrantedAuthority("ROLE_" + r)).toList()));
    }

    // ------------------------------------------------------------------ questions

    @Test
    void staffQuestionsStartAsDraftAndCannotBePublishedByStaff() {
        as("DATA_ENTRY");
        assertThat(questions.create(new QuestionDraft()).status()).isEqualTo(Question.STATUS_DRAFT);

        QuestionDraft publish = new QuestionDraft();
        publish.setStatus("published");
        assertThatThrownBy(() -> questions.create(publish)).isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("Only an admin can publish");
    }

    @Test
    void adminQuestionsStillDefaultToPublishedThroughTheWriter() {
        as("ADMIN");
        QuestionDraft d = new QuestionDraft();
        questions.create(d);
        assertThat(d.getStatus()).isNull(); // the writer applies its own default (published) for admins
    }

    @Test
    void staffCanSubmitButNotPublishOrUnpublish() {
        as("DATA_ENTRY");
        question.setStatus(Question.STATUS_DRAFT);
        assertThat(questions.setStatus(7L, "in_review", null).status()).isEqualTo(Question.STATUS_IN_REVIEW);
        verify(review).record(ContentChange.QUESTION, 7L, "q-1", "submit", "draft → in_review");

        assertThatThrownBy(() -> questions.setStatus(7L, "published", null)).isInstanceOf(ForbiddenException.class);

        question.setStatus(Question.STATUS_PUBLISHED);
        assertThatThrownBy(() -> questions.setStatus(7L, "draft", null)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> questions.deactivate(7L)).isInstanceOf(ForbiddenException.class);
        assertThat(question.getActive()).isTrue();
    }

    @Test
    void aStaffEditToAPublishedQuestionSendsItBackToReview() {
        as("DATA_ENTRY");
        question.setStatus(Question.STATUS_PUBLISHED);
        QuestionDraft d = new QuestionDraft();
        d.setStatus("published"); // a full form sends the current status
        assertThat(questions.update(7L, d).status()).isEqualTo(Question.STATUS_IN_REVIEW);
        verify(review).record(eq(ContentChange.QUESTION), eq(7L), eq("q-1"), eq("update"), contains("waits for an admin"));
    }

    @Test
    void staffCannotDeleteOrSwitchOffAQuestionInAnyStatus() {
        as("DATA_ENTRY");
        for (String status : List.of(Question.STATUS_DRAFT, Question.STATUS_IN_REVIEW, Question.STATUS_PUBLISHED)) {
            question.setStatus(status);
            assertThatThrownBy(() -> questions.deactivate(7L)).isInstanceOf(ForbiddenException.class);
            QuestionDraft off = new QuestionDraft();
            off.setActive(false);
            assertThatThrownBy(() -> questions.update(7L, off)).isInstanceOf(ForbiddenException.class)
                    .hasMessageContaining("switch a question on or off");
        }
        assertThat(question.getActive()).isTrue();

        QuestionDraft unchanged = new QuestionDraft();
        unchanged.setActive(true);
        questions.update(7L, unchanged); // a full form sends the flag back as it was
        assertThat(unchanged.getActive()).isNull();
    }

    @Test
    void adminApprovesAndReturnsWithANote() {
        as("ADMIN");
        question.setStatus(Question.STATUS_IN_REVIEW);
        questions.setStatus(7L, "draft", "Option B is wrong");
        verify(review).record(ContentChange.QUESTION, 7L, "q-1", "return", "in_review → draft — Option B is wrong");

        question.setStatus(Question.STATUS_IN_REVIEW);
        questions.setStatus(7L, "published", null);
        verify(review).record(ContentChange.QUESTION, 7L, "q-1", "approve", "in_review → published");
    }

    // ------------------------------------------------------------------ sections and signs

    @Test
    void staffCannotChangeFreeAccessOrMoveASection() {
        as("DATA_ENTRY");
        SectionDraft free = new SectionDraft();
        free.setIsFree(true);
        assertThatThrownBy(() -> content.updateSection(11L, free)).isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("free access");

        SectionDraft moved = new SectionDraft();
        moved.setNumber("1.3");
        assertThatThrownBy(() -> content.updateSection(11L, moved)).isInstanceOf(ForbiddenException.class);

        SectionDraft off = new SectionDraft();
        off.setActive(false);
        assertThatThrownBy(() -> content.updateSection(11L, off)).isInstanceOf(ForbiddenException.class);
        verify(writer, never()).upsertSection(any(), any(), anyBoolean());
    }

    @Test
    void staffCanEditASectionWhenFreeAccessIsSentUnchanged() {
        as("DATA_ENTRY");
        SectionDraft d = new SectionDraft();
        d.setNumber("1.2");
        d.setInheritFree(true); // section inherits from its chapter today: unchanged
        d.setActive(true);
        d.setTitle(Map.of("am", "ርዕስ"));
        content.updateSection(11L, d);
        verify(writer).upsertSection(d, section, false);
        assertThat(d.getInheritFree()).isNull();
        assertThat(d.getActive()).isNull();
    }

    @Test
    void adminCanChangeFreeAccess() {
        as("ADMIN");
        SectionDraft d = new SectionDraft();
        d.setIsFree(true);
        content.updateSection(11L, d);
        verify(writer).upsertSection(d, section, false);
        verify(review).markItemChecked(ContentChange.SECTION, 11L);
    }

    @Test
    void staffCannotMoveASignToAnotherSectionOrSwitchItOff() {
        as("DATA_ENTRY");
        SignDraft move = new SignDraft();
        move.setSectionId(99L);
        assertThatThrownBy(() -> content.updateSign(21L, move)).isInstanceOf(ForbiddenException.class);
        SignDraft off = new SignDraft();
        off.setActive(false);
        assertThatThrownBy(() -> content.updateSign(21L, off)).isInstanceOf(ForbiddenException.class);
    }

    // ------------------------------------------------------------------ new signs from a co-owner

    /** The writer as far as these rules need it: switches and section. */
    private void signWriter() {
        when(writer.upsertSign(any(), any(), anyBoolean())).thenAnswer(i -> {
            SignDraft d = i.getArgument(0);
            TrafficSign s = i.getArgument(1) == null ? sign : i.getArgument(1);
            if (d.getActive() != null) {
                s.setIsActive(d.getActive());
                if (d.getActive()) {
                    s.setApproval(null);
                }
            }
            if (d.getSectionId() != null) {
                s.setSection(BookSection.builder().id(d.getSectionId()).book(section.getBook()).number("1.3").build());
            }
            return s;
        });
    }

    @Test
    void aCoOwnersNewSignIsHiddenAndWaitsWhateverTheFormSent() {
        as("CO_OWNER", "DATA_ENTRY");
        signWriter();
        SignDraft d = new SignDraft();
        d.setActive(true);
        var created = content.createSign(d);
        assertThat(created.active()).isFalse();
        assertThat(created.approval()).isEqualTo("waiting");
        verify(review).recordHidden(eq(ContentChange.SIGN), eq(21L), eq("w-01"), eq("create"), anyString());
        verify(review, never()).record(any(), any(), any(), any(), any());
    }

    @Test
    void dataEntryCannotAddASignAndAnAdminsSignIsLiveAtOnce() {
        as("DATA_ENTRY");
        assertThatThrownBy(() -> content.createSign(new SignDraft())).isInstanceOf(ForbiddenException.class);
        verify(writer, never()).upsertSign(any(), any(), anyBoolean());

        as("ADMIN");
        signWriter();
        assertThat(content.createSign(new SignDraft()).approval()).isNull();
        assertThat(sign.getIsActive()).isTrue();
    }

    @Test
    void onlyAnAdminApprovesAndOnlyAWaitingSignWithAPicture() {
        sign.setIsActive(false);
        sign.setApproval(TrafficSign.APPROVAL_WAITING);
        as("CO_OWNER", "DATA_ENTRY");
        assertThatThrownBy(() -> content.decideSign(21L, new SignApprovalRequest(true, null))).isInstanceOf(ForbiddenException.class);

        as("ADMIN");
        assertThatThrownBy(() -> content.decideSign(21L, new SignApprovalRequest(true, null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("no picture");
        assertThat(sign.getIsActive()).isFalse();

        sign.setMediaAsset(MediaAsset.builder().id(5L).key("signs/a.png").build());
        var live = content.decideSign(21L, new SignApprovalRequest(true, null));
        assertThat(live.active()).isTrue();
        assertThat(live.approval()).isNull();
        verify(review).record(ContentChange.SIGN, 21L, "w-01", "approve", "waiting → live");
        assertThatThrownBy(() -> content.decideSign(21L, new SignApprovalRequest(false, null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("not waiting");
    }

    @Test
    void aReturnedSignStaysHiddenAndWaitsAgainAfterTheCoOwnerSavesIt() {
        signWriter();
        sign.setIsActive(false);
        sign.setApproval(TrafficSign.APPROVAL_WAITING);
        as("ADMIN");
        assertThat(content.decideSign(21L, new SignApprovalRequest(false, "Wrong picture")).approval()).isEqualTo("returned");
        assertThat(sign.getIsActive()).isFalse();
        verify(review).record(ContentChange.SIGN, 21L, "w-01", "return", "waiting → sent back — Wrong picture");

        as("CO_OWNER", "DATA_ENTRY");
        SignDraft d = new SignDraft();
        d.setSectionId(12L); // allowed while hidden: the admin sees the section before learners do
        var again = content.updateSign(21L, d);
        assertThat(again.approval()).isEqualTo("waiting");
        assertThat(again.sectionId()).isEqualTo(12L);
        assertThat(again.active()).isFalse();
        verify(review).recordHidden(eq(ContentChange.SIGN), eq(21L), eq("w-01"), eq("submit"), anyString());

        SignDraft on = new SignDraft();
        on.setActive(true);
        assertThatThrownBy(() -> content.updateSign(21L, on)).isInstanceOf(ForbiddenException.class);
    }

    @Test
    void anAdminWhoSwitchesAWaitingSignOnInTheEditorApprovesIt() {
        signWriter();
        sign.setIsActive(false);
        sign.setApproval(TrafficSign.APPROVAL_WAITING);
        as("ADMIN");
        SignDraft on = new SignDraft();
        on.setActive(true);
        assertThat(content.updateSign(21L, on).approval()).isNull();
        verify(review).record(ContentChange.SIGN, 21L, "w-01", "approve", null);
    }

    // ------------------------------------------------------------------ media

    @Test
    void theMediaListSaysWhichPicturesNothingUses() {
        when(mediaAssetRepository.findUsedKeys()).thenReturn(java.util.Set.of("signs/a.png"));
        when(mediaAssetRepository.findAll()).thenReturn(List.of(MediaAsset.builder().id(1L).key("signs/a.png").build(),
                MediaAsset.builder().id(2L).key("signs/b.png").build()));
        assertThat(content.media(null)).extracting(m -> m.key() + "=" + m.used())
                .containsExactly("signs/a.png=true", "signs/b.png=false");
    }

    @Test
    void staffUploadNewPicturesButCannotReplaceOrUploadSvg() {
        as("DATA_ENTRY");
        MockMultipartFile png = new MockMultipartFile("file", "a.png", "image/png", new byte[]{1, 2, 3});
        when(mediaService.find("signs/new.png")).thenReturn(Optional.empty());
        when(mediaService.store(eq("signs/new.png"), any())).thenReturn(MediaAsset.builder().id(5L).key("signs/new.png").build());
        content.uploadMedia("signs/new.png", png);
        verify(review).record(ContentChange.MEDIA, 5L, "signs/new.png", "upload", null);

        when(mediaService.find("signs/old.png")).thenReturn(Optional.of(MediaAsset.builder().id(6L).key("signs/old.png").build()));
        assertThatThrownBy(() -> content.uploadMedia("signs/old.png", png)).isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("replace");

        assertThatThrownBy(() -> content.uploadMedia("signs/x.svg", png)).isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("SVG");
        verify(mediaService, never()).store(eq("signs/old.png"), any());
    }

    @Test
    void adminCanReplaceAPicture() {
        as("ADMIN");
        MockMultipartFile png = new MockMultipartFile("file", "a.png", "image/png", new byte[]{1});
        when(mediaService.find("signs/old.png")).thenReturn(Optional.of(MediaAsset.builder().id(6L).key("signs/old.png").build()));
        when(mediaService.store(eq("signs/old.png"), any())).thenReturn(MediaAsset.builder().id(6L).key("signs/old.png").build());
        content.uploadMedia("signs/old.png", png);
        verify(review).record(ContentChange.MEDIA, 6L, "signs/old.png", "replace", null);
    }
}
