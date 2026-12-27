package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.common.dto.ApiResponse;
import com.habeshadrive.theorytest.module.payment.service.BillingReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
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
    @PreAuthorize("hasAnyRole('ADMIN','CO_OWNER')") // totals and counts only; the CSV below names learners
    @Operation(summary = "Revenue and usage summary",
               description = "from/to = yyyy-MM-dd (inclusive, Addis Ababa days; default the last 30 days; at most about "
                       + "10 years). groupBy = day (default), week (starting Monday), month or year, for byPeriod. "
                       + "Revenue counts the amount received, by package, method, day and period; active entitled "
                       + "users; devices seen in 7/30 days.")
    public ResponseEntity<ApiResponse<Map<String, Object>>> summary(@RequestParam(required = false) String from,
                                                                    @RequestParam(required = false) String to,
                                                                    @RequestParam(required = false) String groupBy) {
        return ResponseEntity.ok(ApiResponse.success(reportService.summary(from, to, groupBy)));
    }

    @GetMapping("/revenue/export")
    @Operation(summary = "Paid payments as CSV",
               description = "One row per succeeded payment paid between from and to (inclusive, Addis Ababa days), "
                       + "with the price and the amount received in birr. UTF-8 with a byte-order mark for Excel.")
    public ResponseEntity<byte[]> export(@RequestParam(required = false) String from,
                                         @RequestParam(required = false) String to) {
        String csv = reportService.paidPaymentsCsv(from, to);
        String name = "zey-drive-payments-" + (from == null ? "" : from) + "_" + (to == null ? "" : to) + ".csv";
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name.replaceAll("[^A-Za-z0-9._-]", "") + "\"")
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
