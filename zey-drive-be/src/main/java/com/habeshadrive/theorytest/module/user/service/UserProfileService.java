package com.habeshadrive.theorytest.module.user.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.domain.JurisdictionLanguage;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionLanguageRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.domain.UserLanguage;
import com.habeshadrive.theorytest.module.user.domain.UserSettings;
import com.habeshadrive.theorytest.module.user.dto.request.AddJurisdictionRequest;
import com.habeshadrive.theorytest.module.user.dto.request.ChangePasswordRequest;
import com.habeshadrive.theorytest.module.user.dto.request.UpdateProfileRequest;
import com.habeshadrive.theorytest.module.user.dto.request.UpdateSettingRequest;
import com.habeshadrive.theorytest.module.user.dto.response.UserJurisdictionResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserProfileResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserSettingResponse;
import com.habeshadrive.theorytest.module.user.mapper.UserMapper;
import com.habeshadrive.theorytest.module.user.repository.UserJurisdictionRepository;
import com.habeshadrive.theorytest.module.user.repository.UserLanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserProfileService {
    
    private final UserRepository userRepository;
    private final UserJurisdictionRepository userJurisdictionRepository;
    private final UserLanguageRepository userLanguageRepository;
    private final UserSettingsRepository userSettingsRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final JurisdictionLanguageRepository jurisdictionLanguageRepository;
    private final EntitlementRepository entitlementRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper mapper;
    private final com.habeshadrive.theorytest.module.auth.service.RefreshSessionService refreshSessions;
    private final AccountErasureService accountErasure;
    
    public UserProfileResponse getUserProfile(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        UserProfileResponse response = mapper.toUserProfileResponse(user);
        
        // Get active jurisdiction
        Long activeJurisdictionId = null;
        var activeUserJurisdiction = userJurisdictionRepository.findByUserIdAndIsActiveTrue(userId);
        if (activeUserJurisdiction.isPresent()) {
            var uj = activeUserJurisdiction.get();
            activeJurisdictionId = uj.getJurisdiction().getId();
            UserProfileResponse.JurisdictionInfo jurisdictionInfo = UserProfileResponse.JurisdictionInfo.builder()
                    .id(uj.getJurisdiction().getId())
                    .code(uj.getJurisdiction().getCode())
                    .name(uj.getJurisdiction().getName())
                    .country(UserProfileResponse.CountryInfo.builder()
                            .id(uj.getJurisdiction().getCountry().getId())
                            .code(uj.getJurisdiction().getCountry().getCountryCode())
                            .name(uj.getJurisdiction().getCountry().getName())
                            .flagUrl(uj.getJurisdiction().getCountry().getFlagUrl())
                            .mainLanguageCode(uj.getJurisdiction().getCountry().getMainLanguageCode())
                            .build())
                    .build();
            response.setActiveJurisdiction(jurisdictionInfo);
        }
        
        // Get user languages
        List<UserLanguage> userLanguages = userLanguageRepository.findByUserId(userId);
        List<UserProfileResponse.UserLanguageInfo> userLanguageInfos = userLanguages.stream()
                .map(ul -> UserProfileResponse.UserLanguageInfo.builder()
                        .id(ul.getId())
                        .jurisdictionId(ul.getJurisdiction().getId())
                        .jurisdictionCode(ul.getJurisdiction().getCode())
                        .language(UserProfileResponse.LanguageInfo.builder()
                                .id(ul.getLanguage().getId())
                                .code(ul.getLanguage().getCode())
                                .name(ul.getLanguage().getName())
                                .nativeName(ul.getLanguage().getNativeName())
                                .displayName(ul.getLanguage().getNativeName())
                                .isSource(ul.getLanguage().getIsSource())
                                .isUiEnabled(ul.getLanguage().getIsUiEnabled())
                                .isContentEnabled(ul.getLanguage().getIsContentEnabled())
                                .sortOrder(ul.getLanguage().getSortOrder())
                                .build())
                        .build())
                .collect(Collectors.toList());
        response.setUserLanguages(userLanguageInfos);
        
        // Get subscription info for the active jurisdiction
        if (activeJurisdictionId != null) {
            Optional<Entitlement> activeEntitlement = entitlementRepository
                    .findActiveEntitlement(userId, activeJurisdictionId, Instant.now());
            
            if (activeEntitlement.isPresent()) {
                Entitlement entitlement = activeEntitlement.get();
                UserProfileResponse.SubscriptionInfo subscriptionInfo = UserProfileResponse.SubscriptionInfo.builder()
                        .isActive(true)
                        .type(entitlement.getPurchaseType())
                        .status(entitlement.getStatus())
                        .provider(entitlement.getProvider() != null ? entitlement.getProvider().name() : null)
                        .expiresAt(entitlement.getExpiresAt())
                        .currentPeriodEnd(entitlement.getCurrentPeriodEnd())
                        .autoRenew(entitlement.getAutoRenew())
                        .build();
                response.setSubscription(subscriptionInfo);
            } else {
                response.setSubscription(UserProfileResponse.SubscriptionInfo.builder()
                        .isActive(false)
                        .build());
            }
        } else {
            response.setSubscription(UserProfileResponse.SubscriptionInfo.builder()
                    .isActive(false)
                    .build());
        }
        
        return response;
    }
    
    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        if (request.getFullName() != null) {
            user.setFullName(request.getFullName());
        }
        
        user = userRepository.save(user);
        log.info("Updated profile for user: {}", userId);
        
        return getUserProfile(userId);
    }
    
    /** Changes the password and ends the user's other sign-in sessions (the caller's own session stays). */
    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request, String currentSessionId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        if (user.getPassword() == null || !passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new UnauthorizedException("Current password is incorrect");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        refreshSessions.revokeAllExcept(userId, currentSessionId);

        log.info("Password changed for user: {}", userId);
    }
    
    /**
     * Deletes the account: it is closed first, then its data is erased. If erasing fails the account is still
     * closed, and the nightly job of {@link AccountErasureService} erases it.
     */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public void deleteAccount(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        user.setDeletedAt(Instant.now());
        userRepository.save(user);
        log.info("Closed account of user: {}", userId);
        try {
            accountErasure.erase(userId);
        } catch (RuntimeException e) {
            log.error("Could not erase deleted account {}; the nightly job tries again", userId, e);
        }
    }
    
    public List<UserJurisdictionResponse> getUserJurisdictions(UUID userId) {
        List<UserJurisdiction> jurisdictions = userJurisdictionRepository.findByUserId(userId);
        return jurisdictions.stream()
                .map(this::toUserJurisdictionResponseWithLanguages)
                .collect(Collectors.toList());
    }
    
    private UserJurisdictionResponse toUserJurisdictionResponseWithLanguages(UserJurisdiction userJurisdiction) {
        UserJurisdictionResponse response = mapper.toUserJurisdictionResponse(userJurisdiction);
        
        List<JurisdictionLanguage> jurisdictionLanguages = jurisdictionLanguageRepository
                .findByJurisdictionId(userJurisdiction.getJurisdiction().getId());
        
        List<UserJurisdictionResponse.LanguageInfo> languages = jurisdictionLanguages.stream()
                .map(jl -> UserJurisdictionResponse.LanguageInfo.builder()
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
                        .build())
                .collect(Collectors.toList());
        
        response.setLanguages(languages);
        
        return response;
    }
    
    @Transactional
    public UserJurisdictionResponse addJurisdiction(UUID userId, AddJurisdictionRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        
        Jurisdiction jurisdiction = jurisdictionRepository.findByIdAndDeletedAtIsNull(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));
        
        // Check if already exists
        if (userJurisdictionRepository.findByUserIdAndJurisdictionId(userId, jurisdiction.getId()).isPresent()) {
            throw new BadRequestException("Jurisdiction already added to user");
        }
        
        // If this is the first jurisdiction, make it active
        boolean isFirstJurisdiction = userJurisdictionRepository.findByUserId(userId).isEmpty();
        
        UserJurisdiction userJurisdiction = UserJurisdiction.builder()
                .userId(userId)
                .jurisdiction(jurisdiction)
                .isActive(isFirstJurisdiction)
                .build();
        
        userJurisdiction = userJurisdictionRepository.save(userJurisdiction);
        log.info("Added jurisdiction {} to user {}", jurisdiction.getId(), userId);
        
        return toUserJurisdictionResponseWithLanguages(userJurisdiction);
    }
    
    @Transactional
    public void activateJurisdiction(UUID userId, Long jurisdictionMappingId) {
        UserJurisdiction userJurisdiction = userJurisdictionRepository.findById(jurisdictionMappingId)
                .orElseThrow(() -> new ResourceNotFoundException("User jurisdiction", "id", jurisdictionMappingId));
        
        if (!userJurisdiction.getUserId().equals(userId)) {
            throw new UnauthorizedException("Not authorized to modify this jurisdiction");
        }
        
        // Deactivate all other jurisdictions
        userJurisdictionRepository.deactivateAllForUser(userId);
        
        // Activate this one
        userJurisdiction.setIsActive(true);
        userJurisdictionRepository.save(userJurisdiction);
        
        log.info("Activated jurisdiction {} for user {}", jurisdictionMappingId, userId);
    }
    
    @Transactional
    public void removeJurisdiction(UUID userId, Long jurisdictionMappingId) {
        UserJurisdiction userJurisdiction = userJurisdictionRepository.findById(jurisdictionMappingId)
                .orElseThrow(() -> new ResourceNotFoundException("User jurisdiction", "id", jurisdictionMappingId));
        
        if (!userJurisdiction.getUserId().equals(userId)) {
            throw new UnauthorizedException("Not authorized to remove this jurisdiction");
        }
        
        if (userJurisdiction.getIsActive()) {
            throw new BadRequestException("Cannot remove active jurisdiction. Please activate another jurisdiction first.");
        }
        
        userJurisdictionRepository.delete(userJurisdiction);
        log.info("Removed jurisdiction {} from user {}", jurisdictionMappingId, userId);
    }
    
    public List<UserSettingResponse> getUserSettings(UUID userId) {
        List<UserSettings> settings = userSettingsRepository.findByUserId(userId);
        return settings.stream()
                .map(mapper::toUserSettingResponse)
                .collect(Collectors.toList());
    }
    
    @Transactional
    public UserSettingResponse updateSetting(UUID userId, String settingName, UpdateSettingRequest request) {
        UserSettings setting = userSettingsRepository.findByUserIdAndSettingName(userId, settingName)
                .orElseGet(() -> {
                    // Verify user exists and is not deleted
                    userRepository.findByIdAndDeletedAtIsNull(userId)
                            .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
                    return UserSettings.builder()
                            .userId(userId)
                            .settingName(settingName)
                            .build();
                });
        
        setting.setSettingValue(request.getValue());
        setting = userSettingsRepository.save(setting);
        
        log.info("Updated setting {} for user {}", settingName, userId);
        return mapper.toUserSettingResponse(setting);
    }
    
    @Transactional
    public void deleteSetting(UUID userId, String settingName) {
        UserSettings setting = userSettingsRepository.findByUserIdAndSettingName(userId, settingName)
                .orElseThrow(() -> new ResourceNotFoundException("Setting", "name", settingName));
        
        userSettingsRepository.delete(setting);
        log.info("Deleted setting {} for user {}", settingName, userId);
    }
}