package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.payment.service.BillingReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/billing")
@RequiredArgsConstructor
@SecurityRequirement(name = "Bearer Authentication")
@Tag(name = "Admin - Billing reports")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBillingReportController {

    private final BillingReportService reportService;

    @GetMapping("/summary")
    @Operation(summary = "Revenue and usage summary",
               description = "from/to = yyyy-MM-dd (inclusive, Addis Ababa days; default the last 30 days). "
                       + "Revenue by package, method and day; active entitled users; devices seen in 7/30 days.")
    public ResponseEntity<ApiResponse<Map<String, Object>>> summary(@RequestParam(required = false) String from,
                                                                    @RequestParam(required = false) String to) {
        return ResponseEntity.ok(ApiResponse.success(reportService.summary(from, to)));
    }
}
