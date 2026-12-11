package com.habeshadrive.theorytest.module.user.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.assessment.repository.MockTestRepository;
import com.habeshadrive.theorytest.module.auth.repository.EmailVerificationTokenRepository;
import com.habeshadrive.theorytest.module.gamification.repository.LeaderboardEntryRepository;
import com.habeshadrive.theorytest.module.learning.repository.QuestionFlagRepository;
import com.habeshadrive.theorytest.module.learning.repository.RevisionAttemptRepository;
import com.habeshadrive.theorytest.module.learning.repository.RevisionSessionRepository;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.support.repository.ContactMessageRepository;
import com.habeshadrive.theorytest.module.support.repository.ContactThreadRepository;
import com.habeshadrive.theorytest.module.support.repository.ReportIssueRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.dto.response.GuestMigrateHistoryResponse;
import com.habeshadrive.theorytest.module.user.dto.response.GuestMigrateHistoryResponse.MigratedCounts;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class GuestMigrationService {

    private final UserRepository userRepository;
    private final EntitlementRepository entitlementRepository;
    private final ContactMessageRepository contactMessageRepository;
    private final ContactThreadRepository contactThreadRepository;
    private final EmailVerificationTokenRepository emailVerificationTokenRepository;
    private final LeaderboardEntryRepository leaderboardEntryRepository;
    private final MockTestRepository mockTestRepository;
    private final PaymentRepository paymentRepository;
    private final QuestionFlagRepository questionFlagRepository;
    private final ReportIssueRepository reportIssueRepository;
    private final RevisionAttemptRepository revisionAttemptRepository;
    private final RevisionSessionRepository revisionSessionRepository;
    private final UserSettingsRepository userSettingsRepository;

    /**
     * Migrate all history from an old guest user to the currently authenticated new guest user.
     * Runs inside a single transaction — any failure rolls back everything.
     *
     * @param oldUserId     the old guest user id provided by the frontend
     * @param currentUserId the authenticated new guest user id from the security context
     * @return migration result with counts of updated rows per table
     */
    @Transactional
    public GuestMigrateHistoryResponse migrateGuestHistory(UUID oldUserId, UUID currentUserId) {
        log.info("Guest migration requested: old={} -> new={}", oldUserId, currentUserId);

        // --- Validation ---
        validateMigrationRequest(oldUserId, currentUserId);

        User oldUser = userRepository.findById(oldUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", oldUserId));

        User currentUser = userRepository.findByIdAndDeletedAtIsNull(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUserId));

        validateGuestUsers(oldUser, currentUser);

        List<String> skipped = new ArrayList<>();
        String oldUserIdStr = oldUserId.toString();
        String newUserIdStr = currentUserId.toString();

        // --- Entitlements (conflict-aware: avoid duplicate active entitlements) ---
        int entitlementsCount = migrateEntitlements(oldUserId, currentUserId, skipped);

        // --- Contact Messages ---
        int contactMessages = contactMessageRepository.updateSenderIdBySenderId(oldUserId, currentUserId);
        log.debug("Migrated contact_messages.sender_id: {} rows", contactMessages);

        // --- Contact Threads ---
        int contactThreads = contactThreadRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated contact_threads.user_id: {} rows", contactThreads);

        // --- Email Verification Tokens ---
        int emailTokens = emailVerificationTokenRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated email_verification_tokens.user_id: {} rows", emailTokens);

        // --- Leaderboard Entries (unique constraint: user_id + jurisdiction_id + period_type) ---
        int leaderboardSkipped = leaderboardEntryRepository.deleteConflictingEntries(oldUserId, currentUserId);
        if (leaderboardSkipped > 0) {
            skipped.add("leaderboard_entries: " + leaderboardSkipped + " conflicting rows deleted (new user already had entries for same jurisdiction/period)");
        }
        int leaderboardEntries = leaderboardEntryRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated leaderboard_entries.user_id: {} rows (skipped {} conflicts)", leaderboardEntries, leaderboardSkipped);

        // --- Mock Tests ---
        int mockTests = mockTestRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated mock_tests.user_id: {} rows", mockTests);

        // --- Payments ---
        int payments = paymentRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated payments.user_id: {} rows", payments);

        // --- Question Flags (unique constraint: user_id + question_id) ---
        int flagsSkipped = questionFlagRepository.deleteConflictingFlags(oldUserId, currentUserId);
        if (flagsSkipped > 0) {
            skipped.add("question_flags: " + flagsSkipped + " conflicting rows deleted (new user already flagged same questions)");
        }
        int questionFlags = questionFlagRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated question_flags.user_id: {} rows (skipped {} conflicts)", questionFlags, flagsSkipped);

        int questionReports = 0; // question_reports table removed (report_issues replaces it)

        // --- Report Issues ---
        int reportIssues = reportIssueRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated report_issues.user_id: {} rows", reportIssues);

        // --- Revision Attempts (unique constraint: user_id + question_id + session_id) ---
        // Since sessions are also migrated and attempts reference sessions, update sessions first
        // then attempts. The session_id stays the same so no UK conflict.
        int revisionSessions = revisionSessionRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated revision_sessions.user_id: {} rows", revisionSessions);

        int revisionAttempts = revisionAttemptRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated revision_attempts.user_id: {} rows", revisionAttempts);

        int userActivities = 0; // user_activities table removed (was never written)

        // --- User Settings (unique constraint: user_id + setting_name) ---
        int settingsSkipped = userSettingsRepository.deleteConflictingSettings(oldUserId, currentUserId);
        if (settingsSkipped > 0) {
            skipped.add("user_settings: " + settingsSkipped + " conflicting rows deleted (new user already had same setting names)");
        }
        int userSettings = userSettingsRepository.updateUserIdByUserId(oldUserId, currentUserId);
        log.debug("Migrated user_settings.user_id: {} rows (skipped {} conflicts)", userSettings, settingsSkipped);

        MigratedCounts counts = MigratedCounts.builder()
                .entitlements(entitlementsCount)
                .contactMessages(contactMessages)
                .contactThreads(contactThreads)
                .emailVerificationTokens(emailTokens)
                .leaderboardEntries(leaderboardEntries)
                .mockTests(mockTests)
                .payments(payments)
                .questionFlags(questionFlags)
                .questionReports(questionReports)
                .reportIssues(reportIssues)
                .revisionAttempts(revisionAttempts)
                .revisionSessions(revisionSessions)
                .userActivities(userActivities)
                .userSettings(userSettings)
                .build();

        log.info("Guest migration completed: old={} -> new={}, counts={}", oldUserId, currentUserId, counts);

        return GuestMigrateHistoryResponse.builder()
                .oldUserId(oldUserId)
                .newUserId(currentUserId)
                .migratedCounts(counts)
                .skipped(skipped.isEmpty() ? null : skipped)
                .build();
    }

    // ========== Private Helpers ==========

    private void validateMigrationRequest(UUID oldUserId, UUID currentUserId) {
        if (oldUserId == null) {
            throw new BadRequestException("old_user_id is required");
        }
        if (oldUserId.equals(currentUserId)) {
            throw new BadRequestException("old_user_id must be different from the current authenticated user");
        }
    }

    private void validateGuestUsers(User oldUser, User currentUser) {
        if (!Boolean.TRUE.equals(oldUser.getIsGuest())) {
            throw new BadRequestException("Old user is not a guest user. Migration from registered users is not allowed.");
        }
        if (!Boolean.TRUE.equals(currentUser.getIsGuest())) {
            throw new BadRequestException("Current user is not a guest user. Migration into registered users is not supported.");
        }
        // Old guest user must be soft-deleted (i.e. the old session was invalidated)
        if (oldUser.getDeletedAt() == null) {
            throw new BadRequestException("Old guest user is still active. Migration is only allowed for deleted guest users.");
        }
        // TODO: Add stronger validation if needed, such as:
        //  - Device/session recovery token match
        //  - Previous local session proof
    }

    /**
     * Migrate entitlements with conflict handling.
     * For each old-user entitlement, check if the new user already has an active entitlement
     * for the same jurisdiction. If so, soft-delete the old one to avoid
     * duplicate active entitlements. Otherwise, reassign to the new user.
     */
    private int migrateEntitlements(UUID oldUserId, UUID currentUserId, List<String> skipped) {
        var oldEntitlements = entitlementRepository.findByUserIdAndDeletedAtIsNull(oldUserId);
        if (oldEntitlements.isEmpty()) {
            return 0;
        }

        var newEntitlements = entitlementRepository.findByUserIdAndDeletedAtIsNull(currentUserId);
        int migrated = 0;
        int skippedCount = 0;

        for (var oldEnt : oldEntitlements) {
            boolean conflict = false;

            // Check for duplicate active entitlement by jurisdiction
            if ("active".equals(oldEnt.getStatus()) && oldEnt.getJurisdiction() != null) {
                conflict = newEntitlements.stream().anyMatch(newEnt ->
                        "active".equals(newEnt.getStatus())
                        && oldEnt.getJurisdiction().getId().equals(newEnt.getJurisdiction() != null ? newEnt.getJurisdiction().getId() : null));
            }

            if (conflict) {
                // Soft-delete the old entitlement to avoid duplication
                oldEnt.setDeletedAt(Instant.now());
                oldEnt.setStatus("merged");
                entitlementRepository.save(oldEnt);
                skippedCount++;
            } else {
                oldEnt.setUserId(currentUserId);
                entitlementRepository.save(oldEnt);
                migrated++;
            }
        }

        if (skippedCount > 0) {
            skipped.add("entitlements: " + skippedCount + " duplicate active entitlements soft-deleted (same subscription already exists on new user)");
        }

        log.debug("Migrated entitlements: {} rows, skipped {} conflicts", migrated, skippedCount);
        return migrated;
    }
}
