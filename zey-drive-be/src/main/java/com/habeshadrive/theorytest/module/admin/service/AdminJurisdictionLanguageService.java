package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateJurisdictionLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateJurisdictionLanguageRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.JurisdictionLanguageResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminJurisdictionLanguageService {

    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final LanguageRepository languageRepository;

    @Transactional
    public JurisdictionLanguageResponse createJurisdictionLanguage(CreateJurisdictionLanguageRequest request) {
        Jurisdiction jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));

        Language language = languageRepository.findByIdAndDeletedAtIsNull(request.getLanguageId())
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", request.getLanguageId()));

        if (jurisdictionLanguageRepository.existsByJurisdictionIdAndLanguageId(
                request.getJurisdictionId(), request.getLanguageId())) {
            throw new ConflictException("Language already assigned to this jurisdiction");
        }

        boolean isPrimary = request.getIsPrimary() != null ? request.getIsPrimary() : false;
        boolean isPublic = request.getIsPublic() != null ? request.getIsPublic() : false;

        if (isPrimary) {
            long primaryCount = jurisdictionLanguageRepository.countPrimaryLanguagesByJurisdictionId(request.getJurisdictionId());
            if (primaryCount > 0) {
                JurisdictionLanguage existingPrimary = jurisdictionLanguageRepository
                        .findPrimaryLanguageByJurisdictionId(request.getJurisdictionId())
                        .orElse(null);
                if (existingPrimary != null) {
                    existingPrimary.setIsPrimary(false);
                    jurisdictionLanguageRepository.save(existingPrimary);
                    log.info("Removed primary flag from language {} for jurisdiction {}", 
                            existingPrimary.getLanguage().getId(), request.getJurisdictionId());
                }
            }
        }

        JurisdictionLanguage jurisdictionLanguage = JurisdictionLanguage.builder()
                .jurisdiction(jurisdiction)
                .language(language)
                .isPrimary(isPrimary)
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .isPublic(isPublic)
                .build();

        jurisdictionLanguage = jurisdictionLanguageRepository.save(jurisdictionLanguage);

        log.info("Created jurisdiction language mapping: jurisdiction={}, language={}, isPrimary={}", 
                jurisdiction.getCode(), language.getCode(), isPrimary);

        return toResponse(jurisdictionLanguage);
    }

    public PageResponse<JurisdictionLanguageResponse> getJurisdictionLanguages(Long jurisdictionId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<JurisdictionLanguage> jurisdictionLanguagePage = jurisdictionLanguageRepository
                .findByJurisdictionId(jurisdictionId, pageable);

        return PageResponse.<JurisdictionLanguageResponse>builder()
                .content(jurisdictionLanguagePage.getContent().stream()
                        .map(this::toResponse)
                        .toList())
                .page(PageResponse.PageInfo.builder()
                        .number(jurisdictionLanguagePage.getNumber())
                        .size(jurisdictionLanguagePage.getSize())
                        .totalElements(jurisdictionLanguagePage.getTotalElements())
                        .totalPages(jurisdictionLanguagePage.getTotalPages())
                        .build())
                .build();
    }

    public List<JurisdictionLanguageResponse> getJurisdictionLanguagesList(Long jurisdictionId) {
        return jurisdictionLanguageRepository.findByJurisdictionId(jurisdictionId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public JurisdictionLanguageResponse getJurisdictionLanguageById(Long id) {
        JurisdictionLanguage jurisdictionLanguage = jurisdictionLanguageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("JurisdictionLanguage", "id", id));
        return toResponse(jurisdictionLanguage);
    }

    @Transactional
    public JurisdictionLanguageResponse updateJurisdictionLanguage(Long id, UpdateJurisdictionLanguageRequest request) {
        JurisdictionLanguage jurisdictionLanguage = jurisdictionLanguageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("JurisdictionLanguage", "id", id));

        if (request.getIsPrimary() != null) {
            if (request.getIsPrimary() && !jurisdictionLanguage.getIsPrimary()) {
                JurisdictionLanguage existingPrimary = jurisdictionLanguageRepository
                        .findPrimaryLanguageByJurisdictionId(jurisdictionLanguage.getJurisdiction().getId())
                        .orElse(null);
                if (existingPrimary != null && !existingPrimary.getId().equals(id)) {
                    existingPrimary.setIsPrimary(false);
                    jurisdictionLanguageRepository.save(existingPrimary);
                    log.info("Removed primary flag from language {} for jurisdiction {}", 
                            existingPrimary.getLanguage().getId(), jurisdictionLanguage.getJurisdiction().getId());
                }
            }
            jurisdictionLanguage.setIsPrimary(request.getIsPrimary());
        }

        if (request.getIsActive() != null) {
            if (!request.getIsActive() && jurisdictionLanguage.getIsPrimary()) {
                throw new BadRequestException("Cannot deactivate primary language. Set another language as primary first.");
            }
            jurisdictionLanguage.setIsActive(request.getIsActive());
        }

        if (request.getIsPublic() != null) {
            jurisdictionLanguage.setIsPublic(request.getIsPublic());
        }

        jurisdictionLanguage = jurisdictionLanguageRepository.save(jurisdictionLanguage);

        log.info("Updated jurisdiction language mapping {}", id);

        return toResponse(jurisdictionLanguage);
    }

    @Transactional
    public void deleteJurisdictionLanguage(Long id) {
        JurisdictionLanguage jurisdictionLanguage = jurisdictionLanguageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("JurisdictionLanguage", "id", id));

        if (jurisdictionLanguage.getIsPrimary()) {
            throw new BadRequestException("Cannot delete primary language. Set another language as primary first.");
        }

        jurisdictionLanguageRepository.delete(jurisdictionLanguage);

        log.info("Deleted jurisdiction language mapping {}", id);
    }

    private JurisdictionLanguageResponse toResponse(JurisdictionLanguage jurisdictionLanguage) {
        return JurisdictionLanguageResponse.builder()
                .id(jurisdictionLanguage.getId())
                .jurisdictionId(jurisdictionLanguage.getJurisdiction().getId())
                .jurisdictionCode(jurisdictionLanguage.getJurisdiction().getCode())
                .jurisdictionName(jurisdictionLanguage.getJurisdiction().getName())
                .language(toLanguageResponse(jurisdictionLanguage.getLanguage()))
                .isPrimary(jurisdictionLanguage.getIsPrimary())
                .isActive(jurisdictionLanguage.getIsActive())
                .isPublic(jurisdictionLanguage.getIsPublic())
                .createdAt(jurisdictionLanguage.getCreatedAt())
                .updatedAt(jurisdictionLanguage.getUpdatedAt())
                .build();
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
                .createdAt(language.getCreatedAt())
                .updatedAt(language.getUpdatedAt())
                .build();
    }
}
