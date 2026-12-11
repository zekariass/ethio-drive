package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateLanguageRequest;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminLanguageService {
    
    private final LanguageRepository languageRepository;
    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;
    
    @Transactional
    public LanguageResponse createLanguage(CreateLanguageRequest request) {
        log.info("Creating language with code: {}", request.getCode());
        
        if (languageRepository.existsByCodeAndDeletedAtIsNull(request.getCode())) {
            throw new ConflictException("Language with code '" + request.getCode() + "' already exists");
        }
        
        Language language = Language.builder()
                .code(request.getCode().toLowerCase())
                .name(request.getName())
                .nativeName(request.getNativeName())
                .isSource(false)
                .isUiEnabled(Boolean.TRUE.equals(request.getIsUiEnabled()))
                .isContentEnabled(Boolean.TRUE.equals(request.getIsContentEnabled()))
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 100)
                .build();
        
        language = languageRepository.save(language);
        log.info("Language created successfully with ID: {}", language.getId());
        
        return toLanguageResponse(language);
    }
    
    public Page<LanguageResponse> getAllLanguages(Boolean includeDeleted, Pageable pageable) {
        log.info("Fetching all languages, includeDeleted: {}", includeDeleted);
        
        Page<Language> languages;
        if (includeDeleted != null && includeDeleted) {
            languages = languageRepository.findAll(pageable);
        } else {
            languages = languageRepository.findByDeletedAtIsNull(pageable);
        }
        
        return languages.map(this::toLanguageResponse);
    }
    
    public List<LanguageResponse> getAllLanguagesList(Boolean includeDeleted) {
        log.info("Fetching all languages list, includeDeleted: {}", includeDeleted);
        
        List<Language> languages;
        if (includeDeleted != null && includeDeleted) {
            languages = languageRepository.findAll();
        } else {
            languages = languageRepository.findByDeletedAtIsNull();
        }
        
        return languages.stream()
                .map(this::toLanguageResponse)
                .collect(Collectors.toList());
    }
    
    public LanguageResponse getLanguageById(Long id) {
        log.info("Fetching language by ID: {}", id);
        
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", id));
        
        return toLanguageResponse(language);
    }
    
    public LanguageResponse getLanguageByCode(String code) {
        log.info("Fetching language by code: {}", code);
        
        Language language = languageRepository.findByCodeAndDeletedAtIsNull(code.toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("Language", "code", code));
        
        return toLanguageResponse(language);
    }
    
    @Transactional
    public LanguageResponse updateLanguage(Long id, UpdateLanguageRequest request) {
        log.info("Updating language with ID: {}", id);
        
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", id));
        
        if (language.getDeletedAt() != null) {
            throw new ConflictException("Cannot update deleted language. Please restore it first.");
        }
        
        if (request.getName() != null) {
            language.setName(request.getName());
        }
        
        if (request.getNativeName() != null) {
            language.setNativeName(request.getNativeName());
        }

        if (request.getIsUiEnabled() != null) {
            language.setIsUiEnabled(request.getIsUiEnabled());
        }

        if (request.getIsContentEnabled() != null) {
            language.setIsContentEnabled(request.getIsContentEnabled());
        }

        if (request.getSortOrder() != null) {
            language.setSortOrder(request.getSortOrder());
        }

        language = languageRepository.save(language);
        log.info("Language updated successfully: {}", id);
        
        return toLanguageResponse(language);
    }
    
    @Transactional
    public void deleteLanguage(Long id) {
        log.info("Soft deleting language with ID: {}", id);
        
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", id));
        
        if (language.getDeletedAt() != null) {
            throw new ConflictException("Language is already deleted");
        }
        
        long usageCount = jurisdictionLanguageRepository.countByLanguageId(id);
        if (usageCount > 0) {
            throw new ConflictException("Cannot delete language. It is currently used by " + usageCount + " jurisdiction(s)");
        }
        
        language.setDeletedAt(Instant.now());
        languageRepository.save(language);
        
        log.info("Language soft deleted successfully: {}", id);
    }
    
    @Transactional
    public LanguageResponse restoreLanguage(Long id) {
        log.info("Restoring language with ID: {}", id);
        
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", id));
        
        if (language.getDeletedAt() == null) {
            throw new ConflictException("Language is not deleted");
        }
        
        if (languageRepository.existsByCodeAndDeletedAtIsNull(language.getCode())) {
            throw new ConflictException("Cannot restore. Another language with code '" + language.getCode() + "' already exists");
        }
        
        language.setDeletedAt(null);
        language = languageRepository.save(language);
        
        log.info("Language restored successfully: {}", id);
        
        return toLanguageResponse(language);
    }
    
    @Transactional
    public void permanentlyDeleteLanguage(Long id) {
        log.info("Permanently deleting language with ID: {}", id);
        
        Language language = languageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", id));
        
        long usageCount = jurisdictionLanguageRepository.countByLanguageId(id);
        if (usageCount > 0) {
            throw new ConflictException("Cannot permanently delete language. It is currently used by " + usageCount + " jurisdiction(s)");
        }
        
        languageRepository.delete(language);
        
        log.info("Language permanently deleted: {}", id);
    }
    
    private LanguageResponse toLanguageResponse(Language language) {
        return LanguageResponse.builder()
                .id(language.getId())
                .code(language.getCode())
                .name(language.getName())
                .nativeName(language.getNativeName())
                .displayName(language.getNativeName())
                .isSource(language.getIsSource())
                .isUiEnabled(language.getIsUiEnabled())
                .isContentEnabled(language.getIsContentEnabled())
                .sortOrder(language.getSortOrder())
                .deletedAt(language.getDeletedAt())
                .createdAt(language.getCreatedAt())
                .updatedAt(language.getUpdatedAt())
                .build();
    }
}
