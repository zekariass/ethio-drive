package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.CreateCountryRequest;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateCountryRequest;
import com.habeshadrive.theorytest.module.admin.dto.response.CountryAdminResponse;
import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.repository.CountryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminCountryService {
    
    private final CountryRepository countryRepository;
    
    /**
     * Create a new country
     */
    @Transactional
    public CountryAdminResponse createCountry(CreateCountryRequest request) {
        // Validate unique code
        if (countryRepository.findByCountryCode(request.getCode()).isPresent()) {
            throw new BadRequestException("Country with code '" + request.getCode() + "' already exists");
        }
        
        Country country = Country.builder()
                .countryCode(request.getCode())
                .name(request.getName())
                .active(request.getActive() != null ? request.getActive() : true)
                .build();
        
        country = countryRepository.save(country);
        
        log.info("Created country: {} ({})", country.getName(), country.getCountryCode());
        
        return toCountryAdminResponse(country);
    }
    
    /**
     * List all countries (including soft-deleted)
     */
    public List<CountryAdminResponse> listAllCountries() {
        return countryRepository.findAll().stream()
                .map(this::toCountryAdminResponse)
                .collect(Collectors.toList());
    }
    
    /**
     * Update country
     */
    @Transactional
    public CountryAdminResponse updateCountry(Long countryId, UpdateCountryRequest request) {
        Country country = countryRepository.findById(countryId)
                .orElseThrow(() -> new ResourceNotFoundException("Country", "id", countryId));
        
        // Update fields if provided
        if (request.getName() != null) {
            country.setName(request.getName());
        }
        
        
        if (request.getActive() != null) {
            country.setActive(request.getActive());
        }
        
        country = countryRepository.save(country);
        
        log.info("Updated country: {} ({})", country.getName(), country.getCountryCode());
        
        return toCountryAdminResponse(country);
    }
    
    /**
     * Soft delete country
     */
    @Transactional
    public void deleteCountry(Long countryId) {
        Country country = countryRepository.findById(countryId)
                .orElseThrow(() -> new ResourceNotFoundException("Country", "id", countryId));
        
        // Soft delete by setting active to false
        country.setActive(false);
        countryRepository.save(country);
        
        log.info("Deactivated country: {} ({})", country.getName(), country.getCountryCode());
    }
    
    // ========== Private Helper Methods ==========
    
    private CountryAdminResponse toCountryAdminResponse(Country country) {
        return CountryAdminResponse.builder()
                .id(country.getId())
                .code(country.getCountryCode())
                .name(country.getName())
                .flagUrl(null) // Not in entity
                .active(country.getActive())
                .createdAt(country.getCreatedAt())
                .updatedAt(country.getUpdatedAt())
                .deletedAt(null) // Not in entity - using active flag instead
                .build();
    }
}
