package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateSystemConfigRequest {
    
    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;
    
    @NotBlank(message = "Config name is required")
    private String name;
    
    @NotBlank(message = "Config value is required")
    private String value;
}
