package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateMockTestAdminRequest {
    
    @NotNull(message = "User ID is required")
    private UUID userId;
    
    @NotNull(message = "Jurisdiction ID is required")
    private Long jurisdictionId;
    
    @NotNull(message = "Licence Category ID is required")
    private Long licenceCategoryId;
}
