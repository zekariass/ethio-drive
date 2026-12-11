package com.habeshadrive.theorytest.module.compliance.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.dto.response.CountryResponse;
import com.habeshadrive.theorytest.module.compliance.dto.response.JurisdictionResponse;
import com.habeshadrive.theorytest.module.compliance.mapper.ComplianceMapper;
import com.habeshadrive.theorytest.module.compliance.repository.CountryRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ComplianceService {
    
    private final CountryRepository countryRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;
    private final ComplianceMapper mapper;
    private final com.habeshadrive.theorytest.module.content.repository.CategoryRepository categoryRepository;
    private final com.habeshadrive.theorytest.module.content.repository.QuestionRepository questionRepository;
    
    public List<CountryResponse> getAllCountries(Boolean active) {
        List<Country> countries = (active == null || active) 
                ? countryRepository.findByActiveTrue() 
                : countryRepository.findAll();
        
        return countries.stream()
                .map(this::toCountryResponseWithCounts)
                .collect(Collectors.toList());
    }
    
    public CountryResponse getCountryById(Long id) {
        Country country = countryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Country", "id", id));
        return toCountryResponseWithCounts(country);
    }
    
    public Page<JurisdictionResponse> getAllJurisdictions(Long countryId, Boolean active, Pageable pageable) {
        Page<Jurisdiction> jurisdictions;
        
        if (countryId != null) {
            if (active == null || active) {
                jurisdictions = jurisdictionRepository.findByCountryIdAndActiveTrueAndDeletedAtIsNull(countryId, pageable);
            } else {
                jurisdictions = jurisdictionRepository.findByCountryIdAndDeletedAtIsNull(countryId, pageable);
            }
        } else {
            if (active == null || active) {
                jurisdictions = jurisdictionRepository.findByActiveTrueAndDeletedAtIsNull(pageable);
            } else {
                jurisdictions = jurisdictionRepository.findByDeletedAtIsNull(pageable);
            }
        }
        
        return jurisdictions.map(this::toJurisdictionResponseWithCounts);
    }
    
    public JurisdictionResponse getJurisdictionById(Long id) {
        Jurisdiction jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", id));
        return toJurisdictionResponseWithCounts(jurisdiction);
    }
    
    /**
     * Get jurisdictions by country ID (paginated)
     */
    public Page<JurisdictionResponse> getJurisdictionsByCountry(Long countryId, Boolean active, Pageable pageable) {
        // Validate country exists
        if (!countryRepository.existsById(countryId)) {
            throw new ResourceNotFoundException("Country", "id", countryId);
        }
        
        Page<Jurisdiction> jurisdictions;
        if (active == null || active) {
            jurisdictions = jurisdictionRepository.findByCountryIdAndActiveTrueAndDeletedAtIsNull(countryId, pageable);
        } else {
            jurisdictions = jurisdictionRepository.findByCountryIdAndDeletedAtIsNull(countryId, pageable);
        }
        
        return jurisdictions.map(this::toJurisdictionResponseWithCounts);
    }
    
    /**
     * Get all jurisdictions by country ID (non-paginated)
     */
    public List<JurisdictionResponse> getJurisdictionsByCountryList(Long countryId, Boolean active) {
        // Validate country exists
        if (!countryRepository.existsById(countryId)) {
            throw new ResourceNotFoundException("Country", "id", countryId);
        }
        
        List<Jurisdiction> jurisdictions;
        if (active == null || active) {
            jurisdictions = jurisdictionRepository.findByCountryIdAndActiveTrueAndDeletedAtIsNull(countryId);
        } else {
            // For non-active, we need to fetch all and filter
            jurisdictions = jurisdictionRepository.findAll().stream()
                    .filter(j -> j.getCountry() != null && j.getCountry().getId().equals(countryId) && j.getDeletedAt() == null)
                    .collect(Collectors.toList());
        }
        
        return jurisdictions.stream()
                .map(this::toJurisdictionResponseWithCounts)
                .collect(Collectors.toList());
    }
    
    private CountryResponse toCountryResponseWithCounts(Country country) {
        CountryResponse response = mapper.toCountryResponse(country);
        
        // Count active jurisdictions for this country
        int jurisdictionCount = jurisdictionRepository.countByCountryIdAndActiveTrueAndDeletedAtIsNull(country.getId());
        response.setJurisdictionCount(jurisdictionCount);
        
        return response;
    }
    
    public List<JurisdictionResponse.LanguageInfo> getJurisdictionLanguages(Long jurisdictionId) {
        log.info("Fetching languages for jurisdiction: {}", jurisdictionId);
        
        if (!jurisdictionRepository.existsById(jurisdictionId)) {
            throw new ResourceNotFoundException("Jurisdiction", "id", jurisdictionId);
        }
        
        List<JurisdictionLanguage> jurisdictionLanguages = jurisdictionLanguageRepository
                .findByJurisdictionIdAndIsActiveTrueAndIsPublicTrue(jurisdictionId);
        
        return jurisdictionLanguages.stream()
                .map(jl -> JurisdictionResponse.LanguageInfo.builder()
                        .id(jl.getLanguage().getId())
                        .code(jl.getLanguage().getCode())
                        .name(jl.getLanguage().getName())
                        .nativeName(jl.getLanguage().getNativeName())
                        .displayName(jl.getLanguage().getNativeName())
                        .isSource(jl.getLanguage().getIsSource())
                        .isUiEnabled(jl.getLanguage().getIsUiEnabled())
                        .isContentEnabled(jl.getLanguage().getIsContentEnabled())
                        .sortOrder(jl.getLanguage().getSortOrder())
                        .isPrimary(jl.getIsPrimary())
                        .isActive(jl.getIsActive())
                        .isPublic(jl.getIsPublic())
                        .build())
                .collect(Collectors.toList());
    }
    
    private JurisdictionResponse toJurisdictionResponseWithCounts(Jurisdiction jurisdiction) {
        JurisdictionResponse response = mapper.toJurisdictionResponse(jurisdiction);
        
        // Query actual category and question counts for this jurisdiction
        long categoryCount = categoryRepository.countByJurisdictionIdAndDeletedAtIsNull(jurisdiction.getId());
        int questionCount = questionRepository.countByJurisdictionIdAndActiveTrue(jurisdiction.getId());
        
        response.setCategoryCount((int) categoryCount);
        response.setQuestionCount(questionCount);
        
        // Populate languages
        List<JurisdictionLanguage> jurisdictionLanguages = jurisdictionLanguageRepository
                .findByJurisdictionId(jurisdiction.getId());
        
        List<JurisdictionResponse.LanguageInfo> languages = jurisdictionLanguages.stream()
                .map(jl -> JurisdictionResponse.LanguageInfo.builder()
                        .id(jl.getLanguage().getId())
                        .code(jl.getLanguage().getCode())
                        .name(jl.getLanguage().getName())
                        .nativeName(jl.getLanguage().getNativeName())
                        .displayName(jl.getLanguage().getNativeName())
                        .isSource(jl.getLanguage().getIsSource())
                        .isUiEnabled(jl.getLanguage().getIsUiEnabled())
                        .isContentEnabled(jl.getLanguage().getIsContentEnabled())
                        .sortOrder(jl.getLanguage().getSortOrder())
                        .isPrimary(jl.getIsPrimary())
                        .isActive(jl.getIsActive())
                        .isPublic(jl.getIsPublic())
                        .build())
                .collect(Collectors.toList());
        
        response.setLanguages(languages);
        
        return response;
    }
}
