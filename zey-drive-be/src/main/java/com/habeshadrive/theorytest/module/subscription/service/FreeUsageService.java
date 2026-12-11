package com.habeshadrive.theorytest.module.subscription.service;

import com.habeshadrive.theorytest.common.exception.SubscriptionRequiredException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.subscription.domain.FreeUsageConfig;
import com.habeshadrive.theorytest.module.subscription.domain.UserFreeUsage;
import com.habeshadrive.theorytest.module.subscription.repository.FreeUsageConfigRepository;
import com.habeshadrive.theorytest.module.subscription.repository.UserFreeUsageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class FreeUsageService {

    private final UserFreeUsageRepository userFreeUsageRepository;
    private final FreeUsageConfigRepository freeUsageConfigRepository;
    private final EntitlementRepository entitlementRepository;
    private final JurisdictionRepository jurisdictionRepository;

    @Value("${app.free-usage.default-free-days:7}")
    private int defaultFreeDays;

    @Value("${app.free-usage.default-free-questions:50}")
    private int defaultFreeQuestions;

    @Value("${app.free-usage.default-free-mock-tests:2}")
    private int defaultFreeMockTests;

    /**
     * Check if user has access (either active entitlement or within free usage limits)
     * For mock test submissions - delegates to mock test access check
     * Throws SubscriptionRequiredException if access is denied
     */
    @Transactional
    public void checkAccessOrThrow(UUID userId, Long jurisdictionId) {
        checkMockTestAccessOrThrow(userId, jurisdictionId);
    }

    /**
     * Increment questions answered count for user in jurisdiction
     * Should be called after each revision question answer submission
     */
    @Transactional
    public void incrementQuestionsAnswered(UUID userId, Long jurisdictionId) {
        UserFreeUsage freeUsage = getOrCreateUserFreeUsage(userId, jurisdictionId);
        freeUsage.setQuestionsAnswered(freeUsage.getQuestionsAnswered() + 1);
        userFreeUsageRepository.save(freeUsage);

        log.debug("Incremented questions answered for user {} in jurisdiction {}: {}/{}",
                userId, jurisdictionId, freeUsage.getQuestionsAnswered(), freeUsage.getFreeQuestions());
    }

    /**
     * Create UserFreeUsage record for a new user
     * Called during user registration
     */
    @Transactional
    public UserFreeUsage createUserFreeUsage(UUID userId, Long jurisdictionId) {
        // Check if already exists
        return userFreeUsageRepository.findByUserIdAndJurisdictionId(userId, jurisdictionId)
                .orElseGet(() -> {
                    // Get config for jurisdiction or use defaults
                    FreeUsageConfig config = freeUsageConfigRepository.findByJurisdictionId(jurisdictionId)
                            .orElse(null);

                    int freeDays = config != null ? config.getFreeDays() : defaultFreeDays;
                    int freeQuestions = config != null ? config.getFreeQuestions() : defaultFreeQuestions;
                    int freeMockTests = config != null ? config.getFreeMockTests() : defaultFreeMockTests;

                    Jurisdiction jurisdiction = jurisdictionRepository.findById(jurisdictionId)
                            .orElseThrow(() -> new IllegalArgumentException("Jurisdiction not found: " + jurisdictionId));

                    UserFreeUsage newUsage = UserFreeUsage.builder()
                            .userId(userId)
                            .jurisdiction(jurisdiction)
                            .freeDays(freeDays)
                            .freeQuestions(freeQuestions)
                            .freeMockTests(freeMockTests)
                            .daysUsed(0)
                            .questionsAnswered(0)
                            .mockTestsTaken(0)
                            .build();

                    UserFreeUsage saved = userFreeUsageRepository.save(newUsage);
                    log.info("Created free usage record for user {} in jurisdiction {}: {} days, {} questions, {} mock tests",
                            userId, jurisdictionId, freeDays, freeQuestions, freeMockTests);
                    return saved;
                });
    }

    /**
     * Get or create UserFreeUsage for user and jurisdiction
     */
    @Transactional
    public UserFreeUsage getOrCreateUserFreeUsage(UUID userId, Long jurisdictionId) {
        return userFreeUsageRepository.findByUserIdAndJurisdictionId(userId, jurisdictionId)
                .orElseGet(() -> createUserFreeUsage(userId, jurisdictionId));
    }

    /**
     * Get user's free usage status
     */
    @Transactional(readOnly = true)
    public UserFreeUsage getUserFreeUsage(UUID userId, Long jurisdictionId) {
        return userFreeUsageRepository.findByUserIdAndJurisdictionId(userId, jurisdictionId)
                .orElse(null);
    }

    /**
     * Check if user has access without throwing exception
     * Returns true if user has active entitlement
     */
    @Transactional(readOnly = true)
    public boolean hasAccess(UUID userId, Long jurisdictionId) {
        return entitlementRepository.hasActiveEntitlement(userId, jurisdictionId, Instant.now());
    }

    /**
     * Check if user has access to mock tests
     * Validates free mock tests limit
     * Throws SubscriptionRequiredException if access is denied
     */
    @Transactional
    public void checkMockTestAccessOrThrow(UUID userId, Long jurisdictionId) {
        // First check if user has active entitlement
        boolean hasActiveEntitlement = entitlementRepository.hasActiveEntitlement(userId, jurisdictionId, Instant.now());

        if (hasActiveEntitlement) {
            log.debug("User {} has active entitlement for jurisdiction {}", userId, jurisdictionId);
            return; // User has paid subscription, allow access
        }

        // No active entitlement, check free mock test usage
        UserFreeUsage freeUsage = getOrCreateUserFreeUsage(userId, jurisdictionId);

        // Check if free mock tests exceeded
        if (freeUsage.getMockTestsTaken() >= freeUsage.getFreeMockTests()) {
            log.warn("User {} exceeded free mock tests limit ({} mock tests) for jurisdiction {}",
                    userId, freeUsage.getFreeMockTests(), jurisdictionId);
            throw new SubscriptionRequiredException(
                    "You have reached your free mock test limit. Please subscribe to continue practicing.",
                    "FREE_USAGE_EXCEEDED");
        }

        log.debug("User {} has free mock test access: {}/{} mock tests",
                userId, freeUsage.getMockTestsTaken(), freeUsage.getFreeMockTests());
    }

    /**
     * Increment mock tests taken count for user in jurisdiction
     * Should be called when user accesses mock test questions
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void incrementMockTestsTaken(UUID userId, Long jurisdictionId) {
        UserFreeUsage freeUsage = getOrCreateUserFreeUsage(userId, jurisdictionId);
        log.info("FREE USAGE BEFORE: {}", freeUsage.getMockTestsTaken());
        freeUsage.setMockTestsTaken(freeUsage.getMockTestsTaken() + 1);
        freeUsage = userFreeUsageRepository.save(freeUsage);
        log.info("FREE USAGE AFTER: {}", freeUsage.getMockTestsTaken());

        log.debug("Incremented mock tests taken for user {} in jurisdiction {}: {}/{}",
                userId, jurisdictionId, freeUsage.getMockTestsTaken(), freeUsage.getFreeMockTests());
    }
}
