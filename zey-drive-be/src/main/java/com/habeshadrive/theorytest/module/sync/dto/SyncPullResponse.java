package com.habeshadrive.theorytest.module.sync.dto;

import java.time.Instant;
import java.util.List;

/** GET /api/v1/sync/pull?since= (CONTRACT §7). Every updatedAt is server time. */
public record SyncPullResponse(
        Instant serverTime,
        List<Flag> flags,
        List<Bookmark> bookmarks,
        List<Progress> readingProgress,
        List<MockTestResult> mockTests) {

    public record Flag(Long questionId, boolean flagged, Instant updatedAt) { }

    public record Bookmark(Long sectionId, boolean bookmarked, Instant updatedAt) { }

    public record Progress(Long sectionId, double progress, boolean completed, Instant updatedAt) { }

    public record MockTestResult(String sessionId, Long id, Long licenceCategoryId, int score, boolean passed,
                                 int total, int passMark, Instant completedAt) { }
}
