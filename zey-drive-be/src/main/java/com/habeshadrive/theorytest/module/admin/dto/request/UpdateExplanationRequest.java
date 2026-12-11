package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateExplanationRequest {
    
    private String text;
    
    private Map<String, Object> translations;
}
