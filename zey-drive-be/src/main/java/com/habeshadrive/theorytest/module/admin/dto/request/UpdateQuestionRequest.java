package com.habeshadrive.theorytest.module.admin.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateQuestionRequest {
    
    private Long categoryId;
    
    private String question;
    
    private Map<String, Object> translations;
    
    private List<Map<String, Object>> assets;
    
    /** Optional stable code (e.g. "q-0001"); generated when absent */
    private String code;

    /** draft | in_review | published (default published for admin-created questions) */
    private String status;

    /** SINGLE_CHOICE | TRUE_FALSE */
    private String questionType;

    /** 1..3 */
    private Integer difficulty;

    private Boolean shuffleOptions;

    private String sourceRef;

    private Boolean active;
}
