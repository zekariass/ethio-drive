package com.habeshadrive.theorytest.module.user.mapper;

import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.domain.UserJurisdiction;
import com.habeshadrive.theorytest.module.user.domain.UserSettings;
import com.habeshadrive.theorytest.module.user.dto.response.UserJurisdictionResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserProfileResponse;
import com.habeshadrive.theorytest.module.user.dto.response.UserSettingResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface UserMapper {
    
    @Mapping(target = "activeJurisdiction", ignore = true)
    @Mapping(target = "subscription", ignore = true)
    UserProfileResponse toUserProfileResponse(User user);
    
    @Mapping(source = "jurisdiction.id", target = "jurisdictionId")
    @Mapping(source = "jurisdiction.code", target = "jurisdictionCode")
    @Mapping(source = "jurisdiction.name", target = "jurisdictionName")
    @Mapping(source = "jurisdiction.country.countryCode", target = "countryCode")
    @Mapping(target = "languages", ignore = true)
    UserJurisdictionResponse toUserJurisdictionResponse(UserJurisdiction userJurisdiction);
    
    UserSettingResponse toUserSettingResponse(UserSettings settings);
}