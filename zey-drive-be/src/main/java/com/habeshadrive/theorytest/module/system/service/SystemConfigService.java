package com.habeshadrive.theorytest.module.system.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.YouTubeLinks;
import com.habeshadrive.theorytest.module.payment.service.BillingSettings;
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
        
        String value = request.getConfigValue().trim();
        validate(configKey, value);
        config.setConfigValue(value);
        config = repository.save(config);
        
        log.info("Updated system config: {} = {}", configKey, value);
        return mapper.toResponse(config);
    }

    private static void validate(String configKey, String value) {
        if (BillingSettings.HELP_VIDEO_URL.equals(configKey)) {
            if (!value.isEmpty() && YouTubeLinks.videoId(value).isEmpty()) {
                throw new BadRequestException("Paste the link of one YouTube video, for example https://youtu.be/… (or leave it empty for no video)");
            }
        } else if (value.isEmpty()) {
            throw new BadRequestException("Config value is required");
        }
    }
}