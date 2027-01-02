package com.habeshadrive.theorytest.module.user.service;

import com.habeshadrive.theorytest.common.storage.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Erases the data of a deleted account, as the privacy policy promises. The row in {@code users} stays without
 * anything that identifies the person, because payments, entitlements and referral commissions point at it and
 * have to be kept for the books.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountErasureService {

    /** Tables with nothing to keep. What hangs below their rows goes with them (ON DELETE CASCADE). */
    private static final List<String> PERSONAL_TABLES = List.of(
            "revision_attempts", "revision_sessions", "question_flags", "reading_progress", "section_bookmarks",
            "mock_tests", "leaderboard_entries", "user_free_usage", "sync_events", "sync_tombstones",
            "device_reclaims", "entitlement_leases", "devices", "user_languages", "user_jurisdictions", "user_settings",
            "email_verification_tokens", "password_reset_tokens", "refresh_tokens", "contact_threads");

    private final JdbcTemplate jdbc;
    private final StorageService storage;
    private final TransactionTemplate tx;

    /**
     * Erases one account that is already marked as deleted; does nothing for any other. Safe to repeat: the account
     * counts as erased only when everything went, the picture files included.
     */
    public void erase(UUID userId) {
        List<String> pictures = jdbc.queryForList("""
                SELECT i.storage_key FROM issue_images i JOIN report_issues r ON r.id = i.issue_id
                  JOIN users u ON u.id = r.user_id
                 WHERE u.id = ? AND u.deleted_at IS NOT NULL AND NOT i.by_staff
                """, String.class, userId);
        pictures.forEach(storage::delete);
        tx.executeWithoutResult(status -> eraseRows(userId));
    }

    private void eraseRows(UUID userId) {
        List<Map<String, Object>> found = jdbc.queryForList(
                "SELECT email, phone_number FROM users WHERE id = ? AND deleted_at IS NOT NULL AND erased_at IS NULL FOR UPDATE",
                userId);
        if (found.isEmpty()) {
            return;
        }
        // codes are stored by address, and the address may belong to a new account by now: only the old ones
        jdbc.update("DELETE FROM email_otps WHERE lower(email) = lower(?) AND created_at <= (SELECT deleted_at FROM users WHERE id = ?)",
                found.get(0).get("email"), userId);
        jdbc.update("DELETE FROM phone_otps WHERE phone_number = ? AND created_at <= (SELECT deleted_at FROM users WHERE id = ?)",
                found.get(0).get("phone_number"), userId);

        PERSONAL_TABLES.forEach(table -> jdbc.update("DELETE FROM " + table + " WHERE user_id = ?", userId));
        jdbc.update("DELETE FROM guest_sessions WHERE guest_user_id = ?", userId);

        // Reports about the person go. Reports about the content stay, without the person or their pictures.
        jdbc.update("DELETE FROM report_issues WHERE user_id = ? AND source <> 'BACKOFFICE' AND issue_type IN ('PAYMENT', 'ACCOUNT')",
                userId);
        jdbc.update("DELETE FROM issue_images WHERE NOT by_staff AND issue_id IN (SELECT id FROM report_issues WHERE user_id = ?)",
                userId);
        jdbc.update("UPDATE report_issues SET user_id = NULL, contact = NULL WHERE user_id = ?", userId);

        // kept for the books, but it no longer gives access
        jdbc.update("UPDATE entitlements SET status = 'canceled', canceled_at = COALESCE(canceled_at, NOW()), updated_at = NOW() "
                + "WHERE user_id = ? AND status = 'active'", userId);
        jdbc.update("UPDATE users SET full_name = NULL, email = NULL, password = NULL, provider_id = NULL, phone_number = NULL, "
                + "email_verified = FALSE, erased_at = NOW(), updated_at = NOW() WHERE id = ?", userId);
        log.info("Erased the data of deleted account {}", userId);
    }

    /** Accounts deleted before erasing existed, guests that became an account, and any that failed the first time. */
    @Scheduled(cron = "${account.erasure-cron:0 45 3 * * *}")
    public void erasePending() {
        List<UUID> pending = jdbc.queryForList(
                "SELECT id FROM users WHERE deleted_at IS NOT NULL AND erased_at IS NULL ORDER BY deleted_at", UUID.class);
        int failed = 0;
        for (UUID userId : pending) {
            try {
                erase(userId);
            } catch (RuntimeException e) {
                failed++;
                log.error("Could not erase deleted account {}; trying again tomorrow", userId, e);
            }
        }
        if (!pending.isEmpty()) {
            log.info("Erased {} of {} deleted accounts", pending.size() - failed, pending.size());
        }
    }
}
