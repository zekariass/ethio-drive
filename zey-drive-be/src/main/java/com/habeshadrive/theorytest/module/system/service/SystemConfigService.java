package com.habeshadrive.theorytest.module.system.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.dto.request.UpdateSystemConfigRequest;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import com.habeshadrive.theorytest.module.system.mapper.SystemMapper;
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
public class SystemConfigService {
    
    private final SystemConfigRepository repository;
    private final SystemMapper mapper;
    
    public List<SystemConfigResponse> getAllConfigs() {
        return repository.findAll().stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }
    
    public SystemConfigResponse getConfigByKey(String configKey) {
        SystemConfig config = repository.findByConfigKey(configKey)
                .orElseThrow(() -> new ResourceNotFoundException("System config", "key", configKey));
        return mapper.toResponse(config);
    }
    
    public String getConfigValue(String configKey) {
        return repository.findByConfigKey(configKey)
                .map(SystemConfig::getConfigValue)
                .orElseThrow(() -> new ResourceNotFoundException("System config", "key", configKey));
    }
    
    public Integer getConfigValueAsInt(String configKey) {
        String value = getConfigValue(configKey);
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException e) {
            log.error("Config value for {} is not a valid integer: {}", configKey, value);
            throw new IllegalStateException("Invalid integer config value for: " + configKey);
        }
    }
    
    @Transactional
    public SystemConfigResponse updateConfig(String configKey, UpdateSystemConfigRequest request) {
        SystemConfig config = repository.findByConfigKey(configKey)
                .orElseThrow(() -> new ResourceNotFoundException("System config", "key", configKey));
        
        config.setConfigValue(request.getConfigValue());
        config = repository.save(config);
        
        log.info("Updated system config: {} = {}", configKey, request.getConfigValue());
        return mapper.toResponse(config);
    }
}