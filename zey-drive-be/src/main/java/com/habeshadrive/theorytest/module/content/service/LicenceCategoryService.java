package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.common.i18n.ContentLanguageResolver;
import com.habeshadrive.theorytest.common.i18n.Localized;
import com.habeshadrive.theorytest.common.i18n.TextResolver;
import com.habeshadrive.theorytest.module.content.domain.*;
import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.dto.response.LicenceCategoryResponse;
import com.habeshadrive.theorytest.module.content.repository.QuestionRepository;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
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
public class LicenceCategoryService {
    
    private final LicenceCategoryRepository licenceCategoryRepository;
    private final QuestionRepository questionRepository;
    private final ContentLanguageResolver languageResolver;
    
    /**
     * Get all licence categories for a jurisdiction
     */
    public List<LicenceCategoryResponse> getLicenceCategoriesByJurisdiction(Long jurisdictionId) {
        log.info("Getting licence categories for jurisdiction: {}", jurisdictionId);
        
        List<LicenceCategory> licenceCategories = licenceCategoryRepository.findByJurisdictionIdAndActiveTrueOrderBySortOrderAsc(jurisdictionId);
        
        return licenceCategories.stream()
                .map(this::toLicenceCategoryResponse)
                .collect(Collectors.toList());
    }
    
    // ========== Helper Methods ==========
    
    private LicenceCategoryResponse toLicenceCategoryResponse(LicenceCategory licenceCategory) {
        int questionCount = (int) questionRepository.countPublishedForLicenceCategory(licenceCategory.getId());
        
        Localized<LicenceCategoryTranslation> text = TextResolver.pick(licenceCategory.getTranslations(), languageResolver.resolve());
        return LicenceCategoryResponse.builder()
                .id(licenceCategory.getId())
                .code(licenceCategory.getCode())
                .name(text.get(LicenceCategoryTranslation::getName))
                .description(text.get(LicenceCategoryTranslation::getDescription))
                .fallback(text.fallbackFlag())
                .sortOrder(licenceCategory.getSortOrder())
                .isDefault(licenceCategory.getIsDefault())
                .localIconUrl(licenceCategory.getLocalIconUrl())
                .questionCount(questionCount)
                .build();
    }
}
