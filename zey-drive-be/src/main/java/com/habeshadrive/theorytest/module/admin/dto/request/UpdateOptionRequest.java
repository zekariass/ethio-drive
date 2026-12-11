package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.web.multipart.MultipartFile;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateOptionRequest {
    
    private String text;
    
    private String translations; // JSON string when sent via multipart/form-data
    
    private MultipartFile asset;
    
    private Boolean isCorrect;
    
    private Integer position;
}
