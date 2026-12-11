package com.habeshadrive.theorytest.module.admin.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class QuestionBasicResponse {
    private Long id;
    private Long categoryId;
    private String categoryName;
    private String question;
    private Boolean active;
    private Instant createdAt;
    private Instant updatedAt;
}
