package com.habeshadrive.theorytest.module.system.mapper;

import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.dto.response.SystemConfigResponse;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface SystemMapper {
    SystemConfigResponse toResponse(SystemConfig config);
}