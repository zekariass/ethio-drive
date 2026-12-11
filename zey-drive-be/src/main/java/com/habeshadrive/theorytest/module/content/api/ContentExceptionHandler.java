package com.habeshadrive.theorytest.module.content.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.ErrorResponse;
import com.habeshadrive.theorytest.module.content.service.ContentValidationException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 400 {success:false, error:{code:"CONTENT_VALIDATION", message, details:[{file, code, reason}]}} */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ContentExceptionHandler {

    @ExceptionHandler(ContentValidationException.class)
    public ResponseEntity<ApiResponse<Void>> handle(ContentValidationException ex) {
        ErrorResponse error = ErrorResponse.builder()
                .code("CONTENT_VALIDATION")
                .message(ex.getMessage())
                .details(ex.getIssues())
                .build();
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ApiResponse.error(error));
    }
}
