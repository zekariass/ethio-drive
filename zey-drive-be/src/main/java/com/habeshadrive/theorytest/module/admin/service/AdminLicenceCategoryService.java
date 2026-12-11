package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateLicenceCategoryRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateLicenceCategoryRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.LicenceCategoryDetailResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.LicenceCategoryResponse;
import com.habeshadrive.theorytest.module.admin.dto.response.QuestionBasicResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.Question;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habeshadrive.theorytest.common.i18n.AdminText;
import com.habeshadrive.theorytest.common.i18n.TranslationDescriptors;
import com.habeshadrive.theorytest.common.i18n.TranslationService;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminLicenceCategoryService {
    
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final QuestionRepository questionRepository;
    private final TranslationService translationService;
    
    /**
     * Create a new licence category
     */
    @Transactional
    public LicenceCategoryResponse createLicenceCategory(CreateLicenceCategoryRequest request) {
        log.info("Creating licence category with code: {} for jurisdiction: {}", 
                request.getCode(), request.getJurisdictionId());
        
        // Validate jurisdiction exists
        Jurisdiction jurisdiction = jurisdictionRepository.findById(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));
        
        // Check for duplicate code within jurisdiction
        if (licenceCategoryRepository.existsByJurisdictionIdAndCode(request.getJurisdictionId(), request.getCode())) {
            throw new ConflictException("Licence category with code '" + request.getCode() + 
                    "' already exists in jurisdiction " + jurisdiction.getName());
        }
        
        // Handle default licence category logic
        Boolean isDefault = request.getIsDefault() != null ? request.getIsDefault() : false;
        if (isDefault) {
            // If setting this as default, unset any existing default for this jurisdiction
            unsetExistingDefault(request.getJurisdictionId(), null);
        }
        
        // Create licence category
        LicenceCategory licenceCategory = LicenceCategory.builder()
                .jurisdiction(jurisdiction)
                .code(request.getCode())
                .isDefault(isDefault)
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0)
                .active(request.getActive() != null ? request.getActive() : Boolean.TRUE)
                .build();
        Map<String, String> source = new LinkedHashMap<>();
        source.put("name", request.getName());
        source.put("description", request.getDescription());
        translationService.setSource(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES, source);
        translationService.applyLoose(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES, request.getTranslations());
        translationService.requireSource(licenceCategory, "Licence category");
        
        licenceCategory = licenceCategoryRepository.save(licenceCategory);
        
        log.info("Created licence category with id: {}", licenceCategory.getId());
        
        return toLicenceCategoryResponse(licenceCategory);
    }
    
    /**
     * Get all licence categories with optional filtering
     */
    public Page<LicenceCategoryResponse> listLicenceCategories(Long jurisdictionId, int page, int size) {
        log.info("Listing licence categories - jurisdictionId: {}, page: {}, size: {}", 
                jurisdictionId, page, size);
        
        Pageable pageable = PageRequest.of(page, size, Sort.by("sortOrder").ascending().and(Sort.by("id")));
        
        Page<LicenceCategory> licenceCategories;
        if (jurisdictionId != null) {
            licenceCategories = licenceCategoryRepository.findByJurisdictionId(jurisdictionId, pageable);
        } else {
            licenceCategories = licenceCategoryRepository.findAll(pageable);
        }
        
        return licenceCategories.map(this::toLicenceCategoryResponse);
    }
    
    /**
     * Get licence category details including assigned questions
     */
    public LicenceCategoryDetailResponse getLicenceCategoryDetails(Long id) {
        log.info("Getting licence category details for id: {}", id);
        
        LicenceCategory licenceCategory = licenceCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Licence category", "id", id));
        
        List<Long> questionIds = questionRepository.findPublishedIdsForLicenceCategory(id);
        
        return toLicenceCategoryDetailResponse(licenceCategory, questionIds);
    }
    
    /**
     * Update licence category
     */
    @Transactional
    public LicenceCategoryResponse updateLicenceCategory(Long id, UpdateLicenceCategoryRequest request) {
        log.info("Updating licence category id: {}", id);
        
        LicenceCategory licenceCategory = licenceCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Licence category", "id", id));
        
        // Update code if provided
        if (request.getCode() != null && !request.getCode().equals(licenceCategory.getCode())) {
            // Check for duplicate code within jurisdiction
            if (licenceCategoryRepository.existsByJurisdictionIdAndCodeAndIdNot(
                    licenceCategory.getJurisdiction().getId(), request.getCode(), id)) {
                throw new ConflictException("Licence category with code '" + request.getCode() + 
                        "' already exists in this jurisdiction");
            }
            licenceCategory.setCode(request.getCode());
        }
        
        Map<String, String> source = new LinkedHashMap<>();
        source.put("name", request.getName());
        source.put("description", request.getDescription());
        translationService.setSource(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES, source);
        translationService.applyLoose(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES, request.getTranslations());

        if (request.getSortOrder() != null) {
            licenceCategory.setSortOrder(request.getSortOrder());
        }
        if (request.getActive() != null) {
            licenceCategory.setActive(request.getActive());
        }
        
        // Update isDefault if provided
        if (request.getIsDefault() != null) {
            if (request.getIsDefault() && !licenceCategory.getIsDefault()) {
                // Setting this as default, unset any existing default for this jurisdiction
                unsetExistingDefault(licenceCategory.getJurisdiction().getId(), id);
            }
            licenceCategory.setIsDefault(request.getIsDefault());
        }
        
        licenceCategory = licenceCategoryRepository.save(licenceCategory);
        
        log.info("Updated licence category id: {}", id);
        
        return toLicenceCategoryResponse(licenceCategory);
    }
    
    /**
     * Delete licence category
     */
    @Transactional
    public void deleteLicenceCategory(Long id) {
        log.info("Deleting licence category id: {}", id);
        
        LicenceCategory licenceCategory = licenceCategoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Licence category", "id", id));
        
        // Delete all question mappings first (cascade will handle this, but being explicit)
        
        // Delete the licence category
        licenceCategoryRepository.delete(licenceCategory);
        
        log.info("Deleted licence category id: {}", id);
    }

    /**
     * Get paginated questions for a licence category (basic info only)
     */
    public Page<QuestionBasicResponse> getPaginatedQuestionsByLicenceCategory(Long licenceCategoryId, int page, int size) {
        log.info("Getting paginated questions for licence category id: {}, page: {}, size: {}", licenceCategoryId, page, size);
        
        if (!licenceCategoryRepository.existsById(licenceCategoryId)) {
            throw new ResourceNotFoundException("Licence category", "id", licenceCategoryId);
        }
        
        Pageable pageable = PageRequest.of(page, size, Sort.by("id").ascending());
        Page<Question> questions = questionRepository.findByLicenceCategoryId(licenceCategoryId, pageable);
        
        return questions.map(this::toQuestionBasicResponse);
    }
    
    /**
     * Unset existing default licence category for a jurisdiction
     * Ensures only one default licence category per jurisdiction
     * @param jurisdictionId The jurisdiction ID
     * @param excludeId The ID to exclude (when updating), null when creating
     */
    private void unsetExistingDefault(Long jurisdictionId, Long excludeId) {
        Optional<LicenceCategory> existingDefault = licenceCategoryRepository
                .findByJurisdictionIdAndIsDefaultTrue(jurisdictionId);
        
        if (existingDefault.isPresent()) {
            LicenceCategory existing = existingDefault.get();
            // Only unset if it's not the same entity we're updating
            if (excludeId == null || !existing.getId().equals(excludeId)) {
                log.info("Unsetting existing default licence category id: {} for jurisdiction: {}", 
                        existing.getId(), jurisdictionId);
                existing.setIsDefault(false);
                licenceCategoryRepository.save(existing);
            }
        }
    }
    
    private LicenceCategoryResponse toLicenceCategoryResponse(LicenceCategory licenceCategory) {
        int questionCount = (int) questionRepository.countPublishedForLicenceCategory(licenceCategory.getId());
        
        return LicenceCategoryResponse.builder()
                .id(licenceCategory.getId())
                .jurisdictionId(licenceCategory.getJurisdiction().getId())
                .jurisdictionCode(licenceCategory.getJurisdiction().getCode())
                .jurisdictionName(licenceCategory.getJurisdiction().getName())
                .code(licenceCategory.getCode())
                .name(AdminText.licenceCategory(licenceCategory))
                .description(AdminText.licenceCategoryDescription(licenceCategory))
                .translations(translationService.toMap(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES))
                .sortOrder(licenceCategory.getSortOrder())
                .active(licenceCategory.getActive())
                .isDefault(licenceCategory.getIsDefault())
                .questionCount(questionCount)
                .createdAt(licenceCategory.getCreatedAt())
                .updatedAt(licenceCategory.getUpdatedAt())
                .build();
    }
    
    private LicenceCategoryDetailResponse toLicenceCategoryDetailResponse(LicenceCategory licenceCategory, List<Long> questionIds) {
        return LicenceCategoryDetailResponse.builder()
                .id(licenceCategory.getId())
                .jurisdictionId(licenceCategory.getJurisdiction().getId())
                .jurisdictionCode(licenceCategory.getJurisdiction().getCode())
                .jurisdictionName(licenceCategory.getJurisdiction().getName())
                .code(licenceCategory.getCode())
                .name(AdminText.licenceCategory(licenceCategory))
                .description(AdminText.licenceCategoryDescription(licenceCategory))
                .translations(translationService.toMap(licenceCategory, TranslationDescriptors.LICENCE_CATEGORIES))
                .sortOrder(licenceCategory.getSortOrder())
                .active(licenceCategory.getActive())
                .isDefault(licenceCategory.getIsDefault())
                .questionIds(questionIds)
                .questionCount(questionIds.size())
                .createdAt(licenceCategory.getCreatedAt())
                .updatedAt(licenceCategory.getUpdatedAt())
                .build();
    }
    
    private QuestionBasicResponse toQuestionBasicResponse(Question question) {
        return QuestionBasicResponse.builder()
                .id(question.getId())
                .categoryId(question.getCategory().getId())
                .categoryName(AdminText.category(question.getCategory()))
                .question(AdminText.question(question))
                .active(question.getActive())
                .createdAt(question.getCreatedAt())
                .updatedAt(question.getUpdatedAt())
                .build();
    }
    
}
