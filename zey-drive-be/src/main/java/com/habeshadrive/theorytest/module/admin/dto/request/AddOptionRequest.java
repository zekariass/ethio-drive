package com.habeshadrive.theorytest.module.admin.dto.request;

import com.habeshadrive.theorytest.common.validation.TextOrAssets;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.web.multipart.MultipartFile;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TextOrAssets(message = "Either text or asset must be provided")
public class AddOptionRequest {
    
    private String text;
    
    private String translations; // JSON string when sent via multipart/form-data
    
    private MultipartFile asset;
    
    @NotNull(message = "isCorrect is required")
    private Boolean isCorrect;
    
    @NotNull(message = "Position is required")
    private Integer position;
}
