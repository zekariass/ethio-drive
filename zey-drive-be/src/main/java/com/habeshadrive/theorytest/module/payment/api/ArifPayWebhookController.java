package com.habeshadrive.theorytest.module.payment.api;

import com.habeshadrive.theorytest.module.payment.service.ArifPayPaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * ArifPay notify callback. ArifPay documents no signature, so the body is stored and then ignored:
 * the call only triggers a status check against ArifPay (see {@link ArifPayPaymentService#handleWebhook}).
 * Always answers 200 so ArifPay does not retry forever; GET is accepted too in case notify is a GET.
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/webhooks/billing/arifpay")
@RequiredArgsConstructor
public class ArifPayWebhookController {

    private final ArifPayPaymentService arifPayPaymentService;

    @RequestMapping(method = {RequestMethod.POST, RequestMethod.GET})
    public ResponseEntity<String> notify(
            @RequestParam(value = "ref", required = false) String ref,
            @RequestBody(required = false) String body) {
        String outcome = arifPayPaymentService.handleWebhook(ref, body);
        return ResponseEntity.ok("OK " + outcome);
    }
}
