package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.module.content.domain.ContentChange;
import com.habeshadrive.theorytest.module.content.repository.ContentChangeRepository;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Which items the next import would overwrite: those whose newest change is a back-office write. */
@ExtendWith(MockitoExtension.class)
class ContentReviewBackofficeVersionsTest {

    @Mock ContentChangeRepository changeRepository;
    @Mock QuestionRepository questionRepository;
    @Mock UserRepository userRepository;

    @InjectMocks ContentReviewService service;

    private static ContentChange change(String type, String label, String action, String at) {
        return ContentChange.builder().entityType(type).entityLabel(label).action(action)
                .changedAt(Instant.parse(at)).build();
    }

    @Test
    void newestChangePerItemDecides() {
        // newest first, as the repository returns them
        when(changeRepository.findByEntityTypeInOrderByChangedAtDescIdDesc(ContentReviewService.IMPORTED_TYPES)).thenReturn(List.of(
                change(ContentChange.QUESTION, "Q3", "update", "2026-12-23T12:00:00Z"),               // edited after a replace
                change(ContentChange.QUESTION, "Q1", ContentChange.ACTION_IMPORT_REPLACE, "2026-12-23T11:00:00Z"),
                change(ContentChange.QUESTION, "Q3", ContentChange.ACTION_IMPORT_REPLACE, "2026-12-23T11:00:00Z"),
                change(ContentChange.QUESTION, "Q1", "update", "2026-12-23T10:00:00Z"),               // replaced since
                change(ContentChange.QUESTION, "Q2", "deactivate", "2026-12-23T09:00:00Z"),           // still open
                change(ContentChange.SECTION, "1.1", "update", "2026-12-22T09:00:00Z")));

        var versions = service.backofficeVersions();

        assertThat(versions.get(ContentChange.QUESTION)).containsOnlyKeys("Q2", "Q3");
        assertThat(versions.get(ContentChange.QUESTION).get("Q3").action()).isEqualTo("update");
        assertThat(versions.get(ContentChange.SECTION)).containsOnlyKeys("1.1");
    }

    @Test
    void importLogRowsAreNeverFlaggedForReview() {
        service.recordImport(ContentChange.SECTION, 7L, "1.1", ContentChange.ACTION_IMPORT_REPLACE, "replaced");

        verify(changeRepository).save(argThat(c -> !c.getNeedsReview() && "1.1".equals(c.getEntityLabel())
                && ContentChange.ACTION_IMPORT_REPLACE.equals(c.getAction())));
    }
}
