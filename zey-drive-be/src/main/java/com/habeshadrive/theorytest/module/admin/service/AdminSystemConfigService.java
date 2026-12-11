package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateSystemConfigRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateSystemConfigValueRequest;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import com.habeshadrive.theorytest.module.system.repository.SystemConfigRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminSystemConfigService {
    
    private final SystemConfigRepository repository;
    private final JurisdictionRepository jurisdictionRepository;
    
    /**
     * Create new system config
     */
    @Transactional
    public SystemConfigResponse createConfig(CreateSystemConfigRequest request) {
        // Check if config already exists
        if (repository.findByJurisdiction_IdAndName(request.getJurisdictionId(), request.getName()).isPresent()) {
            throw new BadRequestException("Config already exists for this jurisdiction and name");
        }
        
        Jurisdiction jurisdiction = jurisdictionRepository.findById(request.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", request.getJurisdictionId()));
        
        SystemConfig config = SystemConfig.builder()
                .jurisdiction(jurisdiction)
                .name(request.getName())
                .value(request.getValue())
                .build();
        
        config = repository.save(config);
        
        log.info("Created system config: {} for jurisdiction {}", config.getName(), config.getJurisdiction().getId());
        
        return toResponse(config);
    }
    
    /**
     * Update system config value
     */
    @Transactional
    public SystemConfigResponse updateConfig(Long id, UpdateSystemConfigValueRequest request) {
        SystemConfig config = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("System config", "id", id));
        
        config.setValue(request.getValue());
        config = repository.save(config);
        
        log.info("Updated system config: {} = {}", config.getName(), config.getValue());
        
        return toResponse(config);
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
