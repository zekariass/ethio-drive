package com.habeshadrive.theorytest.module.compliance.mapper;

import com.habeshadrive.theorytest.module.compliance.domain.Country;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.dto.response.CountryResponse;
import com.habeshadrive.theorytest.module.compliance.dto.response.JurisdictionResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ComplianceMapper {
    
    @Mapping(target = "jurisdictionCount", ignore = true)
    CountryResponse toCountryResponse(Country country);
    
    @Mapping(source = "country.id", target = "country.id")
    @Mapping(source = "country.countryCode", target = "country.code")
    @Mapping(source = "country.name", target = "country.name")
    @Mapping(target = "categoryCount", ignore = true)
    @Mapping(target = "questionCount", ignore = true)
    @Mapping(target = "languages", ignore = true)
    JurisdictionResponse toJurisdictionResponse(Jurisdiction jurisdiction);
}
