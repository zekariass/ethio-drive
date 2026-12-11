package com.habeshadrive.theorytest.module.subscription.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.common.dto.ErrorResponse;
import com.habeshadrive.theorytest.common.exception.SubscriptionRequiredException;
import com.habeshadrive.theorytest.module.device.DeviceRevokedException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Premium gating errors (IMPLEMENTATION_PLAN §4.3, CONTRACT §6): HTTP 403 with
 * {@code error.code} = SUBSCRIPTION_REQUIRED | FREE_USAGE_EXCEEDED | DEVICE_REVOKED.
 * Ordered before {@code GlobalExceptionHandler}, which used to answer 402.
 * <p>
 * Every premium gate answers with exactly one of the two contract codes; a module-specific code
 * (e.g. PREMIUM_REQUIRED, MOCK_TEST_LIMIT_REACHED) is normalised and kept in {@code error.details}.
 */
@Slf4j
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class EntitlementExceptionAdvice {

    @ExceptionHandler(SubscriptionRequiredException.class)
    public ResponseEntity<ApiResponse<Void>> subscriptionRequired(SubscriptionRequiredException ex) {
        String original = ex.getErrorCode();
        String code = contractCode(original);
        log.info("403 {} ({}): {}", code, original, ex.getMessage());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponse.error(ErrorResponse.builder()
                .code(code)
                .message(ex.getMessage())
                .details(original != null && !original.equals(code) ? original : null)
                .build()));
    }

    static String contractCode(String code) {
        if (code == null) return "SUBSCRIPTION_REQUIRED";
        return switch (code) {
            case "FREE_USAGE_EXCEEDED", "MOCK_TEST_LIMIT_REACHED", "FREE_LIMIT_REACHED", "FREE_MOCK_TESTS_EXCEEDED" -> "FREE_USAGE_EXCEEDED";
            default -> "SUBSCRIPTION_REQUIRED";
        };
    }

    @ExceptionHandler(DeviceRevokedException.class)
    public ResponseEntity<ApiResponse<Void>> deviceRevoked(DeviceRevokedException ex) {
        log.info("403 DEVICE_REVOKED ({}): {}", ex.getReason(), ex.getMessage());
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponse.error(ErrorResponse.builder()
                .code("DEVICE_REVOKED")
                .message(ex.getMessage())
                .details(ex.getReason())
                .build()));
    }
}
