package com.habeshadrive.theorytest.module.support.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReplyContactThreadRequest {

    @NotBlank(message = "Message is required")
    private String message;
}
