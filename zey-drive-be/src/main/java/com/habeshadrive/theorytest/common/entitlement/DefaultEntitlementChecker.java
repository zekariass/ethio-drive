package com.habeshadrive.theorytest.common.entitlement;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Fallback {@link EntitlementChecker}: nobody is premium. Free mock tests = {@code system_config 'free.mock_tests'}
 * (default 1) minus the number of mock tests the user has started. Not {@code @Primary}: a BE-3 {@code @Primary}
 * implementation replaces it everywhere without further changes.
 */
@Component
@RequiredArgsConstructor
public class DefaultEntitlementChecker implements EntitlementChecker {

    private final JdbcTemplate jdbc;

    @Override
    public boolean isPremium(UUID userId) {
        return false;
    }

    @Override
    public int freeMockTestsRemaining(UUID userId) {
        if (userId == null) {
            return 0;
        }
        Integer allowed = jdbc.query("SELECT value FROM system_config WHERE name = 'free.mock_tests' ORDER BY id LIMIT 1",
                rs -> rs.next() ? parse(rs.getString(1)) : 1);
        Integer used = jdbc.queryForObject(
                "SELECT count(*) FROM mock_tests WHERE user_id = ?", Integer.class, userId);
        return Math.max(0, (allowed == null ? 1 : allowed) - (used == null ? 0 : used));
    }

    @Override
    public void recordFreeMockTestUse(UUID userId) {
        // The mock_tests row itself is the record.
    }

    private static int parse(String v) {
        try {
            return Integer.parseInt(v.trim());
        } catch (Exception e) {
            return 1;
        }
    }
}
