package com.habeshadrive.theorytest.module.payment.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

/** The learner asks an admin to check a transfer the automatic check refused. */
@Data
public class ReviewRequest {

    @Size(max = 500, message = "The note must be at most 500 characters")
    private String note;
}
