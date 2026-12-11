package com.habeshadrive.theorytest.module.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateMockTestStatusRequest {
    
    @NotBlank(message = "Status is required")
    @Pattern(regexp = "in_progress|completed|abandoned", 
             message = "Status must be one of: in_progress, completed, abandoned")
    private String status;
}
