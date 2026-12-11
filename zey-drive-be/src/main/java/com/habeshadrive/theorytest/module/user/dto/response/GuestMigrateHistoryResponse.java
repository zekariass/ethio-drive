package com.habeshadrive.theorytest.module.user.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GuestMigrateHistoryResponse {

    @JsonProperty("old_user_id")
    private UUID oldUserId;

    @JsonProperty("new_user_id")
    private UUID newUserId;

    @JsonProperty("migrated_counts")
    private MigratedCounts migratedCounts;

    @JsonProperty("skipped")
    private List<String> skipped;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MigratedCounts {

        @JsonProperty("entitlements")
        private int entitlements;

        @JsonProperty("contact_messages")
        private int contactMessages;

        @JsonProperty("contact_threads")
        private int contactThreads;

        @JsonProperty("email_verification_tokens")
        private int emailVerificationTokens;

        @JsonProperty("leaderboard_entries")
        private int leaderboardEntries;

        @JsonProperty("mock_tests")
        private int mockTests;

        @JsonProperty("payments")
        private int payments;

        @JsonProperty("question_flags")
        private int questionFlags;

        @JsonProperty("question_reports")
        private int questionReports;

        @JsonProperty("report_issues")
        private int reportIssues;

        @JsonProperty("revision_attempts")
        private int revisionAttempts;

        @JsonProperty("revision_sessions")
        private int revisionSessions;

        @JsonProperty("user_activities")
        private int userActivities;

        @JsonProperty("user_settings")
        private int userSettings;
    }
}
