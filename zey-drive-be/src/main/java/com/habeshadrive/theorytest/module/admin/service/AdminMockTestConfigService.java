package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateMockTestConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateMockTestConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.MockTestConfigAdminResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.MockTestConfig;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
import com.habeshadrive.theorytest.module.content.repository.MockTestConfigRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminMockTestConfigService {

    private final MockTestConfigRepository mockTestConfigRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;

    /**
     * Create mock test configuration
     */
    @Transactional
    public MockTestConfigAdminResponse createMockTestConfig(CreateMockTestConfigRequest request) {
        // Check if config already exists for this jurisdiction and licence category
        if (mockTestConfigRepository.existsByJurisdictionIdAndLicenceCategoryId(
                request.getJurisdictionId(), request.getLicenceCategoryId())) {
            throw new BadRequestException("Mock test configuration already exists for this jurisdiction and licence category");
        }

        // Validate jurisdiction exists
        Jurisdiction jurisdiction = jurisdictionRepository.findById(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));

        // Validate licence category exists
        LicenceCategory licenceCategory = licenceCategoryRepository.findById(request.getLicenceCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("LicenceCategory", "id", request.getLicenceCategoryId()));

        if (request.getPassMark() > request.getTotalQuestions()) {
            throw new BadRequestException("Pass mark cannot exceed total questions");
        }
        validateTopicWeights(request.getTopicWeights());

        MockTestConfig config = MockTestConfig.builder()
                .jurisdiction(jurisdiction)
                .licenceCategory(licenceCategory)
                .totalQuestions(request.getTotalQuestions())
                .durationMinutes(request.getDurationMinutes())
                .passMark(request.getPassMark())
                .topicWeights(request.getTopicWeights() != null ? request.getTopicWeights() : new java.util.HashMap<>())
                .avoidRecentSessions(request.getAvoidRecentSessions() != null ? request.getAvoidRecentSessions() : 2)
                .active(request.getActive() != null ? request.getActive() : true)
                .build();

        config = mockTestConfigRepository.save(config);

        log.info("Created mock test config for jurisdiction {} ({}) and licence category {} ({}): {} questions, {} minutes, {}% pass",
                jurisdiction.getName(), jurisdiction.getCode(),
                licenceCategory.getCode(), licenceCategory.getCode(),
                config.getTotalQuestions(), config.getDurationMinutes(), config.getPassPercentage());

        return toAdminResponse(config);
    }

    /**
     * List all mock test configurations
     */
    public List<MockTestConfigAdminResponse> listAllConfigs() {
        return mockTestConfigRepository.findAll().stream()
                .map(this::toAdminResponse)
                .collect(Collectors.toList());
    }

    /**
     * Get mock test configuration by ID
     */
    public MockTestConfigAdminResponse getConfigById(Long id) {
        MockTestConfig config = mockTestConfigRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MockTestConfig", "id", id));
        return toAdminResponse(config);
    }

    /**
     * Get mock test configuration by jurisdiction ID and licence category ID
     */
    public MockTestConfigAdminResponse getConfigByJurisdictionAndLicenceCategory(Long jurisdictionId, Long licenceCategoryId) {
        MockTestConfig config = mockTestConfigRepository.findByJurisdictionIdAndLicenceCategoryId(jurisdictionId, licenceCategoryId)
                .orElseThrow(() -> new ResourceNotFoundException("MockTestConfig", "jurisdictionId and licenceCategoryId", 
                        jurisdictionId + ", " + licenceCategoryId));
        return toAdminResponse(config);
    }

    /**
     * Get all mock test configurations by jurisdiction ID
     */
    public List<MockTestConfigAdminResponse> getConfigsByJurisdiction(Long jurisdictionId) {
        return mockTestConfigRepository.findByJurisdictionId(jurisdictionId).stream()
                .map(this::toAdminResponse)
                .collect(Collectors.toList());
    }

    /**
     * Update mock test configuration
     */
    @Transactional
    public MockTestConfigAdminResponse updateConfig(Long id, UpdateMockTestConfigRequest request) {
        MockTestConfig config = mockTestConfigRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MockTestConfig", "id", id));

        if (request.getTotalQuestions() != null) {
            config.setTotalQuestions(request.getTotalQuestions());
        }

        if (request.getDurationMinutes() != null) {
            config.setDurationMinutes(request.getDurationMinutes());
        }

        if (request.getTopicWeights() != null) {
            validateTopicWeights(request.getTopicWeights());
            config.setTopicWeights(request.getTopicWeights());
        }

        if (request.getAvoidRecentSessions() != null) {
            config.setAvoidRecentSessions(request.getAvoidRecentSessions());
        }

        if (request.getPassMark() != null) {
            config.setPassMark(request.getPassMark());
        }

        if (request.getLicenceCategoryId() != null) {
            LicenceCategory licenceCategory = licenceCategoryRepository.findById(request.getLicenceCategoryId())
                    .orElseThrow(() -> new ResourceNotFoundException("LicenceCategory", "id", request.getLicenceCategoryId()));
            config.setLicenceCategory(licenceCategory);
        }

        if (request.getActive() != null) {
            config.setActive(request.getActive());
        }

        // Validate consistency if both total questions and pass mark are being updated
        if (config.getPassMark() > config.getTotalQuestions()) {
            throw new BadRequestException("Pass mark cannot exceed total questions");
        }

        config = mockTestConfigRepository.save(config);

        log.info("Updated mock test config {} for jurisdiction {}", id, config.getJurisdiction().getName());

        return toAdminResponse(config);
    }

    /**
     * Delete mock test configuration
     */
    @Transactional
    public void deleteConfig(Long id) {
        MockTestConfig config = mockTestConfigRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MockTestConfig", "id", id));

        mockTestConfigRepository.delete(config);

        log.info("Deleted mock test config {} for jurisdiction {}", id, config.getJurisdiction().getName());
    }

    /**
     * Convert entity to admin response DTO
     */
    private MockTestConfigAdminResponse toAdminResponse(MockTestConfig config) {
        return MockTestConfigAdminResponse.builder()
                .id(config.getId())
                .jurisdictionId(config.getJurisdiction().getId())
                .jurisdictionName(config.getJurisdiction().getName())
                .jurisdictionCode(config.getJurisdiction().getCode())
                .licenceCategoryId(config.getLicenceCategory().getId())
                .licenceCategoryCode(config.getLicenceCategory().getCode())
                .licenceCategoryName(com.habeshadrive.theorytest.common.i18n.TextResolver.source(
                        config.getLicenceCategory().getTranslations(),
                        com.habeshadrive.theorytest.module.content.domain.LicenceCategoryTranslation::getName))
                .totalQuestions(config.getTotalQuestions())
                .durationMinutes(config.getDurationMinutes())
                .passPercentage(config.getPassPercentage())
                .passMark(config.getPassMark())
                .topicWeights(config.getTopicWeights())
                .avoidRecentSessions(config.getAvoidRecentSessions())
                .active(config.getActive())
                .createdAt(config.getCreatedAt())
                .updatedAt(config.getUpdatedAt())
                .build();
    }

    @org.springframework.beans.factory.annotation.Autowired
    private com.habeshadrive.theorytest.module.content.repository.CategoryRepository topicRepository;

    /** topic_weights keys must be level-1 topic ids, weights >= 0 (CONTRACT §5). {} = weight by bank size. */
    private void validateTopicWeights(java.util.Map<String, Integer> weights) {
        if (weights == null) {
            return;
        }
        for (java.util.Map.Entry<String, Integer> e : weights.entrySet()) {
            long id;
            try {
                id = Long.parseLong(e.getKey());
            } catch (NumberFormatException ex) {
                throw new BadRequestException("topicWeights keys must be level-1 topic ids, got '" + e.getKey() + "'");
            }
            var topic = topicRepository.findByIdAndDeletedAtIsNull(id)
                    .orElseThrow(() -> new BadRequestException("topicWeights: topic " + id + " does not exist"));
            if (topic.getParentCategory() != null) {
                throw new BadRequestException("topicWeights: topic " + id + " is not a level-1 topic");
            }
            if (e.getValue() == null || e.getValue() < 0) {
                throw new BadRequestException("topicWeights: weight for " + id + " must be >= 0");
            }
        }
    }
}
