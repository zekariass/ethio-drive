package com.habeshadrive.theorytest.module.system.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateSystemConfigRequest {
    
    /** May be blank only for settings that can be switched off (see SystemConfigService). */
    @NotNull(message = "Config value is required")
    private String configValue;
}
