package com.habeshadrive.theorytest.module.subscription.service;

import com.habeshadrive.theorytest.common.entitlement.EntitlementChecker;
import com.habeshadrive.theorytest.common.exception.SubscriptionRequiredException;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * The real {@link EntitlementChecker} (IMPLEMENTATION_PLAN §4.3, CONTRACT §3 free rules). {@code @Primary},
 * so it replaces BE-2's fallback everywhere.
 * <ul>
 *   <li>premium = an active, unexpired, non-deleted entitlement (lifetime has no expiry);</li>
 *   <li>free content = topics/books flagged {@code is_free} (a topic is also free when its parent is);</li>
 *   <li>free mock tests = {@code free_usage_configs.free_mock_tests} (then {@code system_config free.mock_tests},
 *       then 1) minus used, where used = max(mock_tests rows, user_free_usage.mock_tests_taken).</li>
 * </ul>
 * Error codes for 403s: {@link #SUBSCRIPTION_REQUIRED}, {@link #FREE_USAGE_EXCEEDED}.
 */
@Service
@Primary
@RequiredArgsConstructor
@Slf4j
public class EntitlementService implements EntitlementChecker {

    public static final String SUBSCRIPTION_REQUIRED = "SUBSCRIPTION_REQUIRED";
    public static final String FREE_USAGE_EXCEEDED = "FREE_USAGE_EXCEEDED";

    private final EntitlementRepository entitlementRepository;
    private final JdbcTemplate jdbc;
    private final FreeUsageService freeUsageService;
    private final DefaultJurisdictionService defaultJurisdictionService;

    // ------------------------------------------------------------------ EntitlementChecker

    @Override
    @Transactional(readOnly = true)
    public boolean isPremium(UUID userId) {
        return userId != null && activeEntitlement(userId).isPresent();
    }

    @Override
    public int freeMockTestsRemaining(UUID userId) {
        if (userId == null) return 0;
        return Math.max(0, freeMockTestsAllowed() - freeMockTestsUsed(userId));
    }

    @Override
    public void recordFreeMockTestUse(UUID userId) {
        if (userId == null) return;
        freeUsageService.incrementMockTestsTaken(userId, defaultJurisdictionService.defaultJurisdictionId());
    }

    // ------------------------------------------------------------------ extras (lease, sync, guards)

    /** The user's best active entitlement: lifetime first, then the latest expiry. */
    @Transactional(readOnly = true)
    public Optional<Entitlement> activeEntitlement(UUID userId) {
        if (userId == null) return Optional.empty();
        List<Entitlement> list = entitlementRepository.findActiveEntitlementsByUserId(userId, Instant.now());
        return list.stream().findFirst();
    }

    public int freeMockTestsAllowed() {
        Long jid = defaultJurisdictionService.defaultJurisdictionId();
        Integer fromConfig = jdbc.query("SELECT free_mock_tests FROM free_usage_configs WHERE jurisdiction_id = ?",
                rs -> rs.next() ? rs.getInt(1) : null, jid);
        if (fromConfig != null) return Math.max(0, fromConfig);
        String sys = jdbc.query("SELECT value FROM system_config WHERE name = 'free.mock_tests' ORDER BY id LIMIT 1",
                rs -> rs.next() ? rs.getString(1) : null);
        try {
            return sys != null ? Math.max(0, Integer.parseInt(sys.trim())) : 1;
        } catch (NumberFormatException e) {
            return 1;
        }
    }

    public int freeMockTestsUsed(UUID userId) {
        if (userId == null) return 0;
        Integer rows = jdbc.queryForObject("SELECT count(*) FROM mock_tests WHERE user_id = ?", Integer.class, userId);
        Integer counter = jdbc.query(
                "SELECT COALESCE(max(mock_tests_taken), 0) FROM user_free_usage WHERE user_id = ?",
                rs -> rs.next() ? rs.getInt(1) : 0, userId);
        return Math.max(rows == null ? 0 : rows, counter == null ? 0 : counter);
    }

    /** Topic ids that are free: is_free topics plus the children of free level-1 topics. */
    public List<Long> freeTopicIds() {
        return jdbc.queryForList("""
                SELECT c.id FROM categories c
                LEFT JOIN categories p ON p.id = c.parent_id
                WHERE c.active AND c.deleted_at IS NULL
                  AND (c.is_free OR (p.id IS NOT NULL AND p.is_free))
                ORDER BY c.id""", Long.class);
    }

    /** Book (chapter) ids flagged free. Sections inherit unless they override is_free. */
    public List<Long> freeBookIds() {
        return jdbc.queryForList("SELECT id FROM books WHERE active AND is_free ORDER BY id", Long.class);
    }

    public boolean isTopicFree(Long topicId) {
        if (topicId == null) return false;
        Boolean free = jdbc.query("""
                SELECT (c.is_free OR COALESCE(p.is_free, FALSE)) FROM categories c
                LEFT JOIN categories p ON p.id = c.parent_id WHERE c.id = ?""",
                rs -> rs.next() ? rs.getBoolean(1) : Boolean.FALSE, topicId);
        return Boolean.TRUE.equals(free);
    }

    public boolean isSectionFree(Long sectionId) {
        if (sectionId == null) return false;
        Boolean free = jdbc.query("""
                SELECT COALESCE(s.is_free, b.is_free) FROM book_sections s JOIN books b ON b.id = s.book_id
                WHERE s.id = ?""", rs -> rs.next() ? rs.getBoolean(1) : Boolean.FALSE, sectionId);
        return Boolean.TRUE.equals(free);
    }

    /** 403 SUBSCRIPTION_REQUIRED unless premium. */
    public void requirePremium(UUID userId) {
        if (!isPremium(userId)) {
            throw new SubscriptionRequiredException("A subscription is required for this content.", SUBSCRIPTION_REQUIRED);
        }
    }

    /** 403 SUBSCRIPTION_REQUIRED unless the topic is free or the user is premium. */
    public void requireTopicAccess(UUID userId, Long topicId) {
        if (!isTopicFree(topicId)) requirePremium(userId);
    }

    /** 403 FREE_USAGE_EXCEEDED when a non-premium user has no free mock test left. */
    public void requireMockTestAllowance(UUID userId) {
        if (isPremium(userId)) return;
        if (freeMockTestsRemaining(userId) <= 0) {
            throw new SubscriptionRequiredException(
                    "You have used your free mock test. Subscribe to take more.", FREE_USAGE_EXCEEDED);
        }
    }
}
