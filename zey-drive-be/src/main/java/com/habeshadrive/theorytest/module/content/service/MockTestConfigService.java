package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.content.domain.MockTestConfig;
import com.habeshadrive.theorytest.module.content.dto.response.MockTestConfigResponse;
import com.habeshadrive.theorytest.module.content.repository.MockTestConfigRepository;
import com.habeshadrive.theorytest.module.subscription.domain.UserFreeUsage;
import com.habeshadrive.theorytest.module.subscription.service.FreeUsageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MockTestConfigService {

    private final MockTestConfigRepository mockTestConfigRepository;
    private final FreeUsageService freeUsageService;

    /**
     * Get active mock test configuration by jurisdiction ID and licence category ID
     */
    @org.springframework.transaction.annotation.Transactional
    public MockTestConfigResponse getConfigByJurisdictionAndLicenceCategory(UUID userId, Long jurisdictionId, Long licenceCategoryId) {
        MockTestConfig config = resolve(jurisdictionId, licenceCategoryId)
                .orElseThrow(() -> new ResourceNotFoundException("MockTestConfig", "jurisdictionId and licenceCategoryId", 
                        jurisdictionId + ", " + licenceCategoryId));

        UserFreeUsage userFreeUsage = freeUsageService.getOrCreateUserFreeUsage(userId, jurisdictionId);
        return toPublicResponse(config, userFreeUsage);
    }

    /**
     * The rules a mock test of this licence category uses (CONTRACT §5): its own active configuration, else the default
     * category's, else the first active one by category order. The app picks the same way (contentRepo getMockConfig).
     */
    public Optional<MockTestConfig> resolve(Long jurisdictionId, Long licenceCategoryId) {
        return mockTestConfigRepository.findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(jurisdictionId, licenceCategoryId)
                .or(() -> mockTestConfigRepository.findActiveDefaultFirst(jurisdictionId).stream().findFirst());
    }

    /**
     * Convert entity to public response DTO
     */
    private MockTestConfigResponse toPublicResponse(MockTestConfig config, UserFreeUsage userFreeUsage) {
        return MockTestConfigResponse.builder()
                .id(config.getId())
                .jurisdictionId(config.getJurisdiction().getId())
                .licenceCategoryId(config.getLicenceCategory().getId())
                .totalQuestions(config.getTotalQuestions())
                .durationMinutes(config.getDurationMinutes())
                .passPercentage(config.getPassPercentage())
                .passMark(config.getPassMark())
                .freeMockTests(userFreeUsage.getFreeMockTests())
                .mockTestsTaken(userFreeUsage.getMockTestsTaken())
                .build();
    }
}
