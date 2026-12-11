package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateJurisdictionRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateJurisdictionRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.JurisdictionAdminResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.CountryRepository;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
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
public class AdminJurisdictionService {
    
    private final JurisdictionRepository jurisdictionRepository;
    private final CountryRepository countryRepository;
    
    /**
     * Create a new jurisdiction
     */
    @Transactional
    public JurisdictionAdminResponse createJurisdiction(CreateJurisdictionRequest request) {
        // Validate unique code
        if (jurisdictionRepository.findByCode(request.getCode()).isPresent()) {
            throw new BadRequestException("Jurisdiction with code '" + request.getCode() + "' already exists");
        }
        
        // Validate country exists
        Country country = countryRepository.findById(request.getCountryId())
                .orElseThrow(() -> new ResourceNotFoundException("Country", "id", request.getCountryId()));
        
        Jurisdiction jurisdiction = Jurisdiction.builder()
                .code(request.getCode())
                .name(request.getName())
                .country(country)
                .active(request.getActive() != null ? request.getActive() : true)
                .build();
        
        jurisdiction = jurisdictionRepository.save(jurisdiction);
        
        log.info("Created jurisdiction: {} ({}) for country {}", 
                jurisdiction.getName(), jurisdiction.getCode(), country.getName());
        
        return toJurisdictionAdminResponse(jurisdiction);
    }
    
    /**
     * List all jurisdictions (including inactive), optionally filtered by country
     */
    public List<JurisdictionAdminResponse> listAllJurisdictions(Long countryId) {
        if (countryId != null) {
            return jurisdictionRepository.findByCountryId(countryId).stream()
                    .map(this::toJurisdictionAdminResponse)
                    .collect(Collectors.toList());
        }
        return jurisdictionRepository.findAll().stream()
                .map(this::toJurisdictionAdminResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Update jurisdiction
     */
    @Transactional
    public JurisdictionAdminResponse updateJurisdiction(Long jurisdictionId, UpdateJurisdictionRequest request) {
        Jurisdiction jurisdiction = jurisdictionRepository.findById(jurisdictionId)
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", jurisdictionId));
        
        // Update fields if provided
        if (request.getName() != null) {
            jurisdiction.setName(request.getName());
        }
        
        
        if (request.getActive() != null) {
            jurisdiction.setActive(request.getActive());
        }
        
        if (request.getCountryId() != null) {
            Country country = countryRepository.findById(request.getCountryId())
                    .orElseThrow(() -> new ResourceNotFoundException("Country", "id", request.getCountryId()));
            jurisdiction.setCountry(country);
        }
        
        jurisdiction = jurisdictionRepository.save(jurisdiction);
        
        log.info("Updated jurisdiction: {} ({})", jurisdiction.getName(), jurisdiction.getCode());
        
        return toJurisdictionAdminResponse(jurisdiction);
    }
    
    /**
     * Soft delete jurisdiction (deactivate)
     */
    @Transactional
    public void deleteJurisdiction(Long jurisdictionId) {
        Jurisdiction jurisdiction = jurisdictionRepository.findById(jurisdictionId)
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", jurisdictionId));
        
        // Soft delete by setting active to false
        jurisdiction.setActive(false);
        jurisdictionRepository.save(jurisdiction);
        
        log.info("Deactivated jurisdiction: {} ({})", jurisdiction.getName(), jurisdiction.getCode());
    }
    
    // ========== Private Helper Methods ==========
    
    private JurisdictionAdminResponse toJurisdictionAdminResponse(Jurisdiction jurisdiction) {
        return JurisdictionAdminResponse.builder()
                .id(jurisdiction.getId())
                .code(jurisdiction.getCode())
                .name(jurisdiction.getName())
                .countryId(jurisdiction.getCountry().getId())
                .countryCode(jurisdiction.getCountry().getCountryCode())
                .countryName(jurisdiction.getCountry().getName())
                .active(jurisdiction.getActive())
                .createdAt(jurisdiction.getCreatedAt())
                .updatedAt(jurisdiction.getUpdatedAt())
                .build();
    }
}
