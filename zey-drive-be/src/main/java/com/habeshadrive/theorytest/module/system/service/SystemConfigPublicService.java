package com.habeshadrive.theorytest.module.system.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import com.habeshadrive.theorytest.module.system.repository.SystemConfigRepository;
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
public class SystemConfigPublicService {
    
    private final SystemConfigRepository repository;
    
    /**
     * Get all system configs for a jurisdiction
     */
    public List<SystemConfigResponse> getConfigsByJurisdiction(Long jurisdictionId) {
        return repository.findByJurisdiction_Id(jurisdictionId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Get specific config value by jurisdiction and name
     */
    public String getConfigValue(Long jurisdictionId, String name) {
        return repository.findByJurisdiction_IdAndName(jurisdictionId, name)
                .map(SystemConfig::getValue)
                .orElseThrow(() -> new ResourceNotFoundException("System config", "name", name));
    }
    
    /**
     * Get config value as integer
     */
    public Integer getConfigValueAsInt(Long jurisdictionId, String name) {
        String value = getConfigValue(jurisdictionId, name);
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            log.error("Config value is not a valid integer: {}", value);
            throw new IllegalStateException("Config value is not a valid integer");
        }
    }
    
    // ========== Private Helper Methods ==========
    
    private SystemConfigResponse toResponse(SystemConfig config) {
        return SystemConfigResponse.builder()
                .id(config.getId())
                .jurisdictionId(config.getJurisdiction().getId())
                .name(config.getName())
                .value(config.getValue())
                .createdAt(config.getCreatedAt())
                .updatedAt(config.getUpdatedAt())
                .build();
    }
}
