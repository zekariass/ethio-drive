package com.habeshadrive.theorytest.common.entitlement;

import java.util.UUID;

/**
 * Answers "may this user see premium content?" for the content module (BE-2).
 * <p>
 * BE-2 ships {@link DefaultEntitlementChecker} (never premium; free mock tests counted from {@code mock_tests}).
 * BE-3 provides the real implementation (entitlements, packages) annotated {@code @Primary}, which then wins
 * every injection point. Implementations must be cheap: they are called on every locked-section read.
 */
public interface EntitlementChecker {

    /** True when the user has an active paid entitlement. {@code null} user (anonymous) → false. */
    boolean isPremium(UUID userId);

    /** Number of free mock tests the user may still start (0 when used up). Premium users are not limited by this. */
    int freeMockTestsRemaining(UUID userId);

    /** Records that a free (non-premium) mock test was started. Called once per started session. */
    void recordFreeMockTestUse(UUID userId);
}
