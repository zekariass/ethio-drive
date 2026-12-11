package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateJurisdictionRequest {
    
    @NotBlank(message = "Jurisdiction code is required")
    @Size(min = 2, max = 10, message = "Jurisdiction code must be 2-10 characters")
    private String code;
    
    @NotBlank(message = "Jurisdiction name is required")
    private String name;
    
    @NotNull(message = "Country ID is required")
    private Long countryId;
    
    
    private Boolean active;
}
