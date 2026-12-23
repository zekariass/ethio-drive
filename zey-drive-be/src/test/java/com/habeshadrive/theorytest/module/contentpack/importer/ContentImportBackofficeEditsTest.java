package com.habeshadrive.theorytest.module.contentpack.importer;

import com.habeshadrive.theorytest.module.admin.dto.AdminContentDtos.ContentChangeView;
import com.habeshadrive.theorytest.module.admin.service.ContentReviewService;
import com.habeshadrive.theorytest.module.content.domain.ContentChange;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.repository.*;
import com.habeshadrive.theorytest.module.content.service.ContentDrafts.QuestionDraft;
import com.habeshadrive.theorytest.module.content.service.ContentSettingsService;
import com.habeshadrive.theorytest.module.content.service.ContentWriter;
import com.habeshadrive.theorytest.module.content.service.MediaService;
import com.habeshadrive.theorytest.module.contentpack.importer.ContentFolderParser.Located;
import com.habeshadrive.theorytest.module.contentpack.importer.ContentFolderParser.Parsed;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;

import java.nio.file.Path;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** An import must not silently overwrite items whose current version was made in the back office. */
@ExtendWith(MockitoExtension.class)
class ContentImportBackofficeEditsTest {

    @Mock ContentWriter writer;
    @Mock ContentSettingsService settings;
    @Mock MediaService mediaService;
    @Mock CategoryRepository categoryRepository;
    @Mock BookRepository bookRepository;
    @Mock BookSectionRepository sectionRepository;
    @Mock QuestionRepository questionRepository;
    @Mock TrafficSignCategoryRepository signCategoryRepository;
    @Mock TrafficSignRepository signRepository;
    @Mock LicenceCategoryRepository licenceCategoryRepository;
    @Mock MediaAssetRepository mediaAssetRepository;
    @Mock PlatformTransactionManager transactionManager;
    @Mock ContentReviewService review;

    @InjectMocks ContentImportService service;

    private static ContentChangeView view(String type, String label) {
        return new ContentChangeView(1L, type, 5L, label, "update", null, "Staff Member", "data_entry",
                Instant.parse("2026-12-23T10:00:00Z"), false, null, null);
    }

    private static Parsed folder(String... questionCodes) {
        Parsed p = new Parsed();
        for (String c : questionCodes) {
            p.questions.add(new Located<>("questions/" + c + ".md", QuestionDraft.builder().code(c).build()));
        }
        return p;
    }

    @Test
    void listsOnlyFolderItemsWithABackofficeVersion() {
        when(review.backofficeVersions()).thenReturn(Map.of(
                ContentChange.QUESTION, Map.of("Q1", view(ContentChange.QUESTION, "Q1")),
                ContentChange.MEDIA, Map.of("signs/a.png", view(ContentChange.MEDIA, "signs/a.png")),
                ContentChange.SECTION, Map.of("9.9", view(ContentChange.SECTION, "9.9"))));
        Parsed p = folder("Q1", "Q2");
        p.media.put("signs/a.png", Path.of("a.png"));
        p.media.put("signs/b.png", Path.of("b.png"));
        ImportReport r = new ImportReport(true);

        Set<String> keys = service.findBackofficeEdits(p, r);

        assertThat(keys).containsExactlyInAnyOrder("question:Q1", "media:signs/a.png");
        assertThat(r.getBackofficeEdits()).extracting(ImportReport.BackofficeEdit::file)
                .containsExactlyInAnyOrder("questions/Q1.md", "media/signs/a.png");
        assertThat(r.getBackofficeEdits().get(0).changedBy()).isEqualTo("Staff Member");
    }

    @Test
    void noBackofficeVersionsMeansNothingToWarnAbout() {
        when(review.backofficeVersions()).thenReturn(Map.of());
        ImportReport r = new ImportReport(true);

        assertThat(service.findBackofficeEdits(folder("Q1"), r)).isEmpty();
        assertThat(r.getBackofficeEdits()).isEmpty();
    }

    @Test
    void keepSkipsTheEditedItemAndWritesTheRest() {
        Parsed p = folder("Q1", "Q2");
        when(questionRepository.findByCode("Q1")).thenReturn(Optional.of(Question.builder().id(5L).code("Q1").build()));
        when(questionRepository.findByCode("Q2")).thenReturn(Optional.empty());
        ImportReport r = new ImportReport(false);

        service.write(p, r, Set.of("question:Q1"), Set.of());

        verify(writer).upsertQuestion(argThat(d -> "Q2".equals(d.getCode())), isNull(), eq(true));
        verify(writer, never()).upsertQuestion(argThat(d -> "Q1".equals(d.getCode())), any(), anyBoolean());
        assertThat(r.getKept()).containsEntry(ContentChange.QUESTION, 1);
        verify(review, never()).recordImport(any(), any(), any(), any(), any());
    }

    @Test
    void replaceOverwritesTheEditAndLogsIt() {
        Parsed p = folder("Q1");
        Question existing = Question.builder().id(5L).code("Q1").build();
        when(questionRepository.findByCode("Q1")).thenReturn(Optional.of(existing));
        ImportReport r = new ImportReport(false);

        service.write(p, r, Set.of(), Set.of("question:Q1"));

        verify(writer).upsertQuestion(argThat(d -> "Q1".equals(d.getCode())), eq(existing), eq(true));
        verify(review).recordImport(eq(ContentChange.QUESTION), eq(5L), eq("Q1"), eq(ContentChange.ACTION_IMPORT_REPLACE), any());
        assertThat(r.getReplaced()).containsEntry(ContentChange.QUESTION, 1);
    }

    @Test
    void editsModeParsesAndRejectsUnknownValues() {
        assertThat(ImportReport.EditsMode.parse(null)).isEqualTo(ImportReport.EditsMode.ASK);
        assertThat(ImportReport.EditsMode.parse(" Keep ")).isEqualTo(ImportReport.EditsMode.KEEP);
        assertThat(ImportReport.EditsMode.parse("replace")).isEqualTo(ImportReport.EditsMode.REPLACE);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> ImportReport.EditsMode.parse("overwrite"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
