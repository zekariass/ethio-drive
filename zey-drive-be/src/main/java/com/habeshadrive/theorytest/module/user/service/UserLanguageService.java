package com.habeshadrive.theorytest.module.user.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.dto.response.LanguageResponse;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserLanguage;
import com.habeshadrive.theorytest.module.user.dto.request.CreateUserLanguageRequest;
import com.habeshadrive.theorytest.module.user.dto.request.CreateUserLanguagesRequest;
import com.habeshadrive.theorytest.module.user.dto.response.UserLanguageResponse;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserLanguageService {

    private final UserLanguageRepository userLanguageRepository;
    private final UserRepository userRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final LanguageRepository languageRepository;
    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;

    @Transactional
    public UserLanguageResponse createUserLanguage(UUID userId, CreateUserLanguageRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Jurisdiction jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));

        Language language = languageRepository.findByIdAndDeletedAtIsNull(request.getLanguageId())
                .orElseThrow(() -> new ResourceNotFoundException("Language", "id", request.getLanguageId()));

        JurisdictionLanguage jurisdictionLanguage = jurisdictionLanguageRepository
                .findByJurisdictionIdAndLanguageId(request.getJurisdictionId(), request.getLanguageId())
                .orElseThrow(() -> new BadRequestException(
                        "Language is not available for this jurisdiction. Please contact administrator."));

        if (!jurisdictionLanguage.getIsActive()) {
            throw new BadRequestException("This language is currently inactive for the jurisdiction");
        }

        if (userLanguageRepository.existsByUserIdAndJurisdictionIdAndLanguageId(
                userId, request.getJurisdictionId(), request.getLanguageId())) {
            throw new ConflictException("User language preference already exists");
        }

        UserLanguage userLanguage = UserLanguage.builder()
                .user(user)
                .jurisdiction(jurisdiction)
                .language(language)
                .build();

        userLanguage = userLanguageRepository.save(userLanguage);

        log.info("Created user language preference: user={}, jurisdiction={}, language={}", 
                userId, jurisdiction.getCode(), language.getCode());

        return toResponse(userLanguage);
    }

    @Transactional
    public List<UserLanguageResponse> createUserLanguages(UUID userId, CreateUserLanguagesRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Jurisdiction jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));

        List<UserLanguage> createdLanguages = request.getLanguageIds().stream()
                .map(languageId -> {
                    Language language = languageRepository.findByIdAndDeletedAtIsNull(languageId)
                            .orElseThrow(() -> new ResourceNotFoundException("Language", "id", languageId));

                    JurisdictionLanguage jurisdictionLanguage = jurisdictionLanguageRepository
                            .findByJurisdictionIdAndLanguageId(request.getJurisdictionId(), languageId)
                            .orElseThrow(() -> new BadRequestException(
                                    "Language " + language.getName() + " is not available for this jurisdiction"));

                    if (!jurisdictionLanguage.getIsActive()) {
                        throw new BadRequestException("Language " + language.getName() + " is currently inactive for the jurisdiction");
                    }

                    if (userLanguageRepository.existsByUserIdAndJurisdictionIdAndLanguageId(
                            userId, request.getJurisdictionId(), languageId)) {
                        log.warn("User language preference already exists: user={}, jurisdiction={}, language={}", 
                                userId, jurisdiction.getCode(), language.getCode());
                        return null;
                    }

                    UserLanguage userLanguage = UserLanguage.builder()
                            .user(user)
                            .jurisdiction(jurisdiction)
                            .language(language)
                            .build();

                    return userLanguageRepository.save(userLanguage);
                })
                .filter(ul -> ul != null)
                .collect(Collectors.toList());

        log.info("Created {} user language preferences: user={}, jurisdiction={}", 
                createdLanguages.size(), userId, jurisdiction.getCode());

        return createdLanguages.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public PageResponse<UserLanguageResponse> getUserLanguages(UUID userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<UserLanguage> userLanguagePage = userLanguageRepository.findByUserId(userId, pageable);

        return PageResponse.<UserLanguageResponse>builder()
                .content(userLanguagePage.getContent().stream()
                        .map(this::toResponse)
                        .toList())
                .page(PageResponse.PageInfo.builder()
                        .number(userLanguagePage.getNumber())
                        .size(userLanguagePage.getSize())
                        .totalElements(userLanguagePage.getTotalElements())
                        .totalPages(userLanguagePage.getTotalPages())
                        .build())
                .build();
    }

    public List<UserLanguageResponse> getUserLanguagesList(UUID userId) {
        return userLanguageRepository.findByUserId(userId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public List<UserLanguageResponse> getUserLanguagesByJurisdiction(UUID userId, Long jurisdictionId) {
        return userLanguageRepository.findByUserIdAndJurisdictionId(userId, jurisdictionId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public UserLanguageResponse getUserLanguageById(UUID userId, Long id) {
        UserLanguage userLanguage = userLanguageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("UserLanguage", "id", id));

        if (!userLanguage.getUser().getId().equals(userId)) {
            throw new ResourceNotFoundException("UserLanguage", "id", id);
        }

        return toResponse(userLanguage);
    }

    @Transactional
    public void deleteUserLanguage(UUID userId, Long id) {
        UserLanguage userLanguage = userLanguageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("UserLanguage", "id", id));

        if (!userLanguage.getUser().getId().equals(userId)) {
            throw new ResourceNotFoundException("UserLanguage", "id", id);
        }

        userLanguageRepository.delete(userLanguage);

        log.info("Deleted user language preference: user={}, id={}", userId, id);
    }

    private UserLanguageResponse toResponse(UserLanguage userLanguage) {
        return UserLanguageResponse.builder()
                .id(userLanguage.getId())
                .userId(userLanguage.getUser().getId())
                .jurisdictionId(userLanguage.getJurisdiction().getId())
                .jurisdictionCode(userLanguage.getJurisdiction().getCode())
                .jurisdictionName(userLanguage.getJurisdiction().getName())
                .language(toLanguageResponse(userLanguage.getLanguage()))
                .createdAt(userLanguage.getCreatedAt())
                .updatedAt(userLanguage.getUpdatedAt())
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
