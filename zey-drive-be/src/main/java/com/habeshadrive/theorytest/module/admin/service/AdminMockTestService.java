package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateMockTestAdminRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateMockTestStatusRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.MockTestAdminResponse;
import com.habeshadrive.theorytest.module.assessment.domain.MockTest;
import com.habeshadrive.theorytest.module.assessment.domain.MockTestItem;
import com.habeshadrive.theorytest.module.assessment.repository.MockTestItemRepository;
import com.habeshadrive.theorytest.module.assessment.repository.MockTestRepository;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
import com.habeshadrive.theorytest.module.system.service.SystemConfigService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminMockTestService {
    
    private final MockTestRepository mockTestRepository;
    private final MockTestItemRepository mockTestItemRepository;
    private final UserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final SystemConfigService systemConfigService;
    
    public Page<MockTestAdminResponse> listAllMockTests(UUID userId, Long jurisdictionId, Long licenceCategoryId, 
                                                         String status, int page, int size, String sortBy, String sortDir) {
        Sort sort = Sort.by(Sort.Direction.fromString(sortDir), sortBy);
        Pageable pageable = PageRequest.of(page, size, sort);
        
        Page<MockTest> mockTests;
        
        // Apply filters
        if (userId != null && jurisdictionId != null && licenceCategoryId != null && status != null) {
            mockTests = mockTestRepository.findByUserIdAndJurisdictionIdAndLicenceCategoryIdAndStatus(
                    userId, jurisdictionId, licenceCategoryId, status, pageable);
        } else if (userId != null && jurisdictionId != null && licenceCategoryId != null) {
            mockTests = mockTestRepository.findByUserIdAndJurisdictionIdAndLicenceCategoryId(
                    userId, jurisdictionId, licenceCategoryId, pageable);
        } else if (userId != null && status != null) {
            mockTests = mockTestRepository.findByUserIdAndStatus(userId, status, pageable);
        } else if (userId != null) {
            mockTests = mockTestRepository.findByUserId(userId, pageable);
        } else if (jurisdictionId != null && status != null) {
            mockTests = mockTestRepository.findByJurisdictionIdAndStatus(jurisdictionId, status, pageable);
        } else if (jurisdictionId != null) {
            mockTests = mockTestRepository.findByJurisdictionId(jurisdictionId, pageable);
        } else if (status != null) {
            mockTests = mockTestRepository.findByStatus(status, pageable);
        } else {
            mockTests = mockTestRepository.findAll(pageable);
        }
        
        return mockTests.map(test -> {
            User user = userRepository.findByIdAndDeletedAtIsNull(test.getUserId()).orElse(null);
            return toMockTestAdminResponse(test, user);
        });
    }
    
    public MockTestAdminResponse getMockTestById(Long id) {
        MockTest mockTest = mockTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test", "id", id));

        User user = userRepository.findByIdAndDeletedAtIsNull(mockTest.getUserId()).orElse(null);
        return toMockTestAdminResponse(mockTest, user);
    }
    
    @Transactional
    public MockTestAdminResponse updateMockTestStatus(Long id, UpdateMockTestStatusRequest request) {
        MockTest mockTest = mockTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test", "id", id));
        
        String oldStatus = mockTest.getStatus();
        mockTest.setStatus(request.getStatus());
        
        // Update timestamps based on status
        if ("completed".equals(request.getStatus()) && mockTest.getCompletedAt() == null) {
            mockTest.setCompletedAt(Instant.now());
        } else if ("abandoned".equals(request.getStatus()) && mockTest.getAbandonedAt() == null) {
            mockTest.setAbandonedAt(Instant.now());
        }
        
        mockTest = mockTestRepository.save(mockTest);
        
        log.info("Admin updated mock test {} status from {} to {}", id, oldStatus, request.getStatus());

        User user = userRepository.findByIdAndDeletedAtIsNull(mockTest.getUserId()).orElse(null);
        return toMockTestAdminResponse(mockTest, user);
    }
    
    @Transactional
    public void deleteMockTest(Long id) {
        MockTest mockTest = mockTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test", "id", id));
        
        // Delete all mock test items first
        mockTestItemRepository.deleteByMockTestId(id);
        
        // Delete the mock test
        mockTestRepository.delete(mockTest);
        
        log.info("Admin deleted mock test {}", id);
    }
    
    private MockTestAdminResponse toMockTestAdminResponse(MockTest mockTest, User user) {
        return MockTestAdminResponse.builder()
                .id(mockTest.getId())
                .userId(mockTest.getUserId())
                .userEmail(user != null ? user.getEmail() : null)
                .userPhone(user != null ? user.getPhoneNumber() : null)
                .userName(user != null ? user.getFullName() : null)
                .jurisdiction(MockTestAdminResponse.JurisdictionInfo.builder()
                        .id(mockTest.getJurisdiction().getId())
                        .code(mockTest.getJurisdiction().getCode())
                        .name(mockTest.getJurisdiction().getName())
                        .build())
                .licenceCategory(MockTestAdminResponse.LicenceCategoryInfo.builder()
                        .id(mockTest.getLicenceCategory().getId())
                        .code(mockTest.getLicenceCategory().getCode())
                        .name(com.habeshadrive.theorytest.common.i18n.TextResolver.source(mockTest.getLicenceCategory().getTranslations(), com.habeshadrive.theorytest.module.content.domain.LicenceCategoryTranslation::getName))
                        .build())
                .status(mockTest.getStatus())
                .totalQuestions(mockTest.getTotalQuestions())
                .questionsAnswered(mockTest.getQuestionsAnswered())
                .correctAnswers(mockTest.getCorrectAnswers())
                .totalScore(mockTest.getTotalScore())
                .passingScore(mockTest.getPassingScore())
                .passed(mockTest.getPassed())
                .totalTimeSeconds(mockTest.getTotalTimeSeconds())
                .startedAt(mockTest.getStartedAt())
                .completedAt(mockTest.getCompletedAt())
                .abandonedAt(mockTest.getAbandonedAt())
                .expiresAt(mockTest.getExpiresAt())
                .createdAt(mockTest.getCreatedAt())
                .updatedAt(mockTest.getUpdatedAt())
                .build();
    }
}
