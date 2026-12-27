package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.config.VerifyEtProperties;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentMethod;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.dto.request.CreateManualPaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.CreatePaymentRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitManualVerificationRequest;
import com.habeshadrive.theorytest.module.payment.dto.request.SubmitVerificationRequest;
import com.habeshadrive.theorytest.module.payment.domain.BillingPeriod;
import com.habeshadrive.theorytest.module.payment.dto.response.CreatePaymentResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.ManualTransferOptionsResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentChannelResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentDetailResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.PaymentMethodResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.SubscriptionPackageResponse;
import com.habeshadrive.theorytest.module.payment.dto.response.VerificationSubmissionResponse;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter;
import com.habeshadrive.theorytest.module.payment.gateway.VerifyEtAdapter;
import com.habeshadrive.theorytest.module.payment.repository.PaymentMethodRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BillingService {

    private final PaymentRepository paymentRepository;
    private final PaymentMethodRepository paymentMethodRepository;
    private final SubscriptionPackageRepository subscriptionPackageRepository;
    private final JurisdictionRepository jurisdictionRepository;
    private final UserRepository userRepository;
    private final com.habeshadrive.theorytest.module.payment.gateway.PaymentGatewayRegistry gatewayRegistry;
    private final ArifPayPaymentService arifPayPaymentService;
    private final org.springframework.transaction.support.TransactionTemplate transactionTemplate;
    private final PaymentFinalizationService paymentFinalizationService;
    private final VerifyEtAdapter verifyEtAdapter;
    private final PaymentVerificationRepository paymentVerificationRepository;
    private final BillingProperties billingProperties;
    private final BillingSettings billingSettings;
    private final com.habeshadrive.theorytest.module.referral.service.ReferralService referralService;
    private final VerifyEtProperties verifyEtProperties;
    private final SubscriptionPackagePublicService subscriptionPackagePublicService;
    private final PaymentSettingsService paymentSettingsService;
    private final com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter veritasAdapter;
    private final com.habeshadrive.theorytest.common.util.TransactionLocks transactionLocks;
    @Value("${app.backend-base-url:}")
    private String backendBaseUrl;

    // ========== Payment Channels ==========

    public List<PaymentChannelResponse> getPaymentChannels(Long jurisdictionId) {
        List<PaymentMethod> methods = paymentMethodRepository
                .findByJurisdictionIdAndIsActiveTrueOrderByDisplayOrderAsc(jurisdictionId);

        Map<String, Boolean> channelAvailability = new HashMap<>();
        channelAvailability.put("ONLINE_PAYMENT", false);
        channelAvailability.put("MANUAL_TRANSFER", false);

        for (PaymentMethod method : methods) {
            if (paymentSettingsService.isOffered(method)) {
                channelAvailability.put(method.getPaymentChannel(), true);
            }
        }

        return List.of(
                PaymentChannelResponse.builder()
                        .channel("ONLINE_PAYMENT")
                        .displayName("Online Payment")
                        .available(channelAvailability.get("ONLINE_PAYMENT"))
                        .build(),
                PaymentChannelResponse.builder()
                        .channel("MANUAL_TRANSFER")
                        .displayName("Manual Transfer")
                        .available(channelAvailability.get("MANUAL_TRANSFER"))
                        .build()
        );
    }

    // ========== Manual Transfer Options ==========

    @Transactional(readOnly = true)
    public ManualTransferOptionsResponse getManualTransferOptions(Long jurisdictionId) {
        List<PaymentMethod> methods = paymentSettingsService.isChannelEnabled(jurisdictionId, "MANUAL_TRANSFER")
                ? paymentMethodRepository.findByJurisdictionIdAndPaymentChannelAndIsActiveTrueOrderByDisplayOrderAsc(
                        jurisdictionId, "MANUAL_TRANSFER").stream().filter(paymentSettingsService::isOffered).toList()
                : List.of();

        List<SubscriptionPackage> packages = subscriptionPackageRepository
                .findActiveByJurisdictionId(jurisdictionId);

        return ManualTransferOptionsResponse.builder()
                .paymentMethods(methods.stream()
                        .map(this::toPaymentMethodResponse)
                        .collect(Collectors.toList()))
                .subscriptionPackages(packages.stream()
                        .map(this::toSubscriptionPackageResponse)
                        .collect(Collectors.toList()))
                .helpVideoId(billingSettings.helpVideoId())
                .build();
    }

    // ========== Payment Methods (MANUAL_TRANSFER only) ==========

    public List<PaymentMethodResponse> getPaymentMethods(Long jurisdictionId) {
        if (!paymentSettingsService.isChannelEnabled(jurisdictionId, "MANUAL_TRANSFER")) {
            return List.of();
        }
        List<PaymentMethod> methods = paymentMethodRepository
                .findByJurisdictionIdAndPaymentChannelAndIsActiveTrueOrderByDisplayOrderAsc(
                        jurisdictionId, "MANUAL_TRANSFER");

        return methods.stream()
                .filter(paymentSettingsService::isOffered)
                .map(this::toPaymentMethodResponse)
                .collect(Collectors.toList());
    }

    private PaymentMethodResponse toPaymentMethodResponse(PaymentMethod method) {

        return PaymentMethodResponse.builder()
                .id(method.getId())
                .code(method.getCode())
                .displayName(method.getDisplayName())
                .paymentChannel(method.getPaymentChannel())
                .displayOrder(method.getDisplayOrder())
                .paymentInstructions(method.getPaymentInstructions())
                .verificationParams(method.getVerificationParams())
                .verificationRail(method.getVerificationRail())
                .receivingAccounts(paymentSettingsService.publicViewsFor(method.getId()))
                .supportsOnlineVerification(method.getSupportsOnlineVerification())
                .supportsManualReview(method.getSupportsManualReview())
                .build();
    }

    // ========== Create Payment (ONLINE_PAYMENT only) ==========

    private record OnlineContext(SubscriptionPackage pkg, Jurisdiction jurisdiction, PaymentMethod method,
                                 User user, String providerCode, String packageName, Payment existing,
                                 com.habeshadrive.theorytest.module.referral.service.ReferralService.Quote quote) { }

    /**
     * CONTRACT §8: {subscriptionPackageId, method: ARIFPAY_CHECKOUT | ARIFPAY_TELEBIRR, phone?}.
     * Not transactional as a whole: the payment row is committed before the gateway is called.
     */
    public CreatePaymentResponse createPayment(UUID userId, CreatePaymentRequest request) {
        OnlineContext ctx = transactionTemplate.execute(status -> loadOnlineContext(userId, request));
        if (ctx.existing() != null) {
            log.info("Idempotent request — returning existing payment {}", ctx.existing().getId());
            return toCreatePaymentResponse(ctx.existing(), ctx.method(), checkoutUrlOf(ctx.existing()));
        }

        String reference = generatePaymentReference();
        if ("ARIFPAY".equalsIgnoreCase(ctx.providerCode())) {
            String method = resolveArifPayMethod(request.getMethod());
            ArifPayPaymentService.Created created = arifPayPaymentService.create(userId, ctx.user(), ctx.pkg(),
                    ctx.method(), ctx.jurisdiction(), method, request.getPhone(), request.getIdempotencyKey(),
                    reference, ctx.packageName(), ctx.quote());
            CreatePaymentResponse resp = toCreatePaymentResponse(created.payment(), ctx.method(), created.checkoutUrl());
            resp.setMessage(created.message());
            return resp;
        }
        if (request.getMethod() != null && request.getMethod().toUpperCase().startsWith("ARIFPAY")) {
            throw new BadRequestException("ArifPay is not the active online payment method");
        }
        return createLegacyOnlinePayment(userId, request, ctx, reference);
    }

    private OnlineContext loadOnlineContext(UUID userId, CreatePaymentRequest request) {
        SubscriptionPackage pkg = subscriptionPackageRepository.findById(request.getSubscriptionPackageId())
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id",
                        request.getSubscriptionPackageId().toString()));
        if (!pkg.isAvailableAt(Instant.now())) {
            throw new BadRequestException("Subscription package is not available");
        }
        Jurisdiction jurisdiction = jurisdictionRepository.findById(pkg.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id",
                        pkg.getJurisdictionId().toString()));
        if (!paymentSettingsService.isChannelEnabled(jurisdiction.getId(), "ONLINE_PAYMENT")) {
            throw new BadRequestException("Online payment is not available at the moment");
        }
        // The active online payment method (one at most, enforced by a DB index)
        PaymentMethod paymentMethod = paymentMethodRepository.findActiveOnlinePaymentMethod()
                .orElseThrow(() -> new BadRequestException("No active online payment method configured"));
        if (!paymentSettingsService.isGatewayReady(paymentMethod)) {
            log.warn("Online payment refused: {} has no API key", paymentMethod.getCode());
            throw new BadRequestException("Online payment is not available at the moment");
        }
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId.toString()));
        Payment existing = null;
        if (request.getIdempotencyKey() != null && !request.getIdempotencyKey().isEmpty()) {
            existing = paymentRepository.findByUserIdAndIdempotencyKey(userId, request.getIdempotencyKey()).orElse(null);
        }
        String provider = paymentMethod.getProviderCode() != null ? paymentMethod.getProviderCode() : paymentMethod.getCode();
        String name = com.habeshadrive.theorytest.common.i18n.AdminText.packageName(pkg);
        var quote = existing != null ? null : referralService.quote(userId, pkg, request.getReferralCode(), Instant.now());
        return new OnlineContext(pkg, jurisdiction, paymentMethod, user, provider, name, existing, quote);
    }

    static String resolveArifPayMethod(String method) {
        if (method == null || method.isBlank()) return ArifPayPaymentService.METHOD_CHECKOUT;
        String m = method.trim().toUpperCase();
        if (ArifPayPaymentService.METHOD_CHECKOUT.equals(m) || ArifPayPaymentService.METHOD_TELEBIRR.equals(m)) return m;
        throw new BadRequestException("method must be ARIFPAY_CHECKOUT or ARIFPAY_TELEBIRR");
    }

    private static String checkoutUrlOf(Payment p) {
        Map<String, Object> snap = p.getPaymentInstructionSnapshot();
        Object url = snap != null ? snap.get("checkoutUrl") : null;
        return url != null ? url.toString() : null;
    }

    /** Previous single-gateway flow (Chapa), kept for when Chapa is the active online method. */
    private CreatePaymentResponse createLegacyOnlinePayment(UUID userId, CreatePaymentRequest request,
                                                           OnlineContext ctx, String paymentReference) {
        SubscriptionPackage pkg = ctx.pkg();
        PaymentMethod paymentMethod = ctx.method();
        OnlinePaymentGatewayAdapter gateway = gatewayRegistry.find(ctx.providerCode())
                .orElseThrow(() -> new BadRequestException("No gateway adapter for " + ctx.providerCode()));

        Payment payment = Payment.builder()
                .userId(userId)
                .jurisdiction(ctx.jurisdiction())
                .subscriptionPackage(pkg)
                .paymentMethodRef(paymentMethod)
                .paymentReference(paymentReference)
                .idempotencyKey(request.getIdempotencyKey())
                .paymentChannel("ONLINE_PAYMENT")
                .checkoutMethod(ctx.providerCode().toUpperCase())
                .amountMinor(ctx.quote().payableMinor())
                .currency(pkg.getCurrency())
                .status("initiated")
                .subscriptionPeriodSnapshot(pkg.getPeriod())
                .durationMonthsSnapshot(pkg.getDurationMonths())
                .durationDaysSnapshot(pkg.getDurationDays())
                .build();
        com.habeshadrive.theorytest.module.referral.service.ReferralService.applyTo(payment, ctx.quote());
        payment = paymentRepository.save(payment);
        log.info("Created payment {} for user {} (ONLINE_PAYMENT, method={})",
                payment.getId(), userId, paymentMethod.getCode());

        User user = ctx.user();
        OnlinePaymentGatewayAdapter.GatewayInitResponse gatewayResponse = gateway.initializeCheckout(
                OnlinePaymentGatewayAdapter.GatewayInitRequest.builder()
                        .paymentReference(paymentReference)
                        .amountMinor(payment.getAmountMinor())
                        .currency(payment.getCurrency())
                        .userEmail(user.getEmail())
                        .userFullName(user.getFullName())
                        .successUrl(request.getSuccessUrl())
                        .cancelUrl(request.getCancelUrl())
                        .callbackUrl(request.getCallbackUrl())
                        .packageName(ctx.packageName())
                        .build());

        if ("failed".equals(gatewayResponse.getStatus())) {
            payment.setStatus("failed");
            payment.setFailedAt(Instant.now());
            paymentRepository.save(payment);
            throw new BadRequestException("Failed to initialize payment gateway: " + gatewayResponse.getMessage());
        }

        payment.setGatewayReference(gatewayResponse.getGatewayReference());
        payment.setStatus("pending");
        payment = paymentRepository.save(payment);
        return toCreatePaymentResponse(payment, paymentMethod, gatewayResponse.getCheckoutUrl());
    }

    // ========== Manual Transfer — Create + Verify ==========

    @Transactional
    public VerificationSubmissionResponse createManualPayment(UUID userId, CreateManualPaymentRequest request) {
        PaymentMethod paymentMethod = validateManualPaymentMethod(request.getPaymentMethodId());
        SubscriptionPackage pkg = validateActivePackage(request.getSubscriptionPackageId());
        Jurisdiction jurisdiction = resolveJurisdiction(pkg, paymentMethod);
        if (!paymentSettingsService.isChannelEnabled(jurisdiction.getId(), "MANUAL_TRANSFER")) {
            throw new BadRequestException("Direct transfer payment is not available at the moment");
        }

        if (request.getIdempotencyKey() != null) {
            Optional<Payment> existing = paymentRepository.findByUserIdAndIdempotencyKey(userId, request.getIdempotencyKey());
            if (existing.isPresent()) {
                return toVerificationSubmissionResponse(existing.get(), "Existing payment returned");
            }
        }

        if (!paymentSettingsService.hasAccountToPayInto(paymentMethod)) {
            throw new BadRequestException("This payment method is not available at the moment");
        }

        Map<String, Object> instructionSnapshot = buildInstructionSnapshot(paymentMethod);
        Instant expiresAt = Instant.now().plus(Duration.ofHours(billingSettings.maxTransferAgeHours()));
        var quote = referralService.quote(userId, pkg, request.getReferralCode(), Instant.now());

        Payment payment = Payment.builder()
                .userId(userId)
                .jurisdiction(jurisdiction)
                .subscriptionPackage(pkg)
                .paymentMethodRef(paymentMethod)
                .paymentReference(generatePaymentReference())
                .paymentChannel("MANUAL_TRANSFER")
                .amountMinor(quote.payableMinor())
                .currency(pkg.getCurrency())
                .status("verification_pending")
                .verificationMode(verificationMode())
                .subscriptionPeriodSnapshot(pkg.getPeriod())
                .durationMonthsSnapshot(pkg.getDurationMonths())
                .durationDaysSnapshot(pkg.getDurationDays())
                .paymentInstructionSnapshot(instructionSnapshot)
                .paymentExpiresAt(expiresAt)
                .idempotencyKey(request.getIdempotencyKey())
                .build();
        com.habeshadrive.theorytest.module.referral.service.ReferralService.applyTo(payment, quote);

        payment = paymentRepository.save(payment);
        log.info("Created manual payment {} for user {} method={}", payment.getId(), userId, paymentMethod.getCode());
        return toVerificationSubmissionResponse(payment, "Payment created. Submit your receipt to verify.");
    }

    @Transactional
    public VerificationSubmissionResponse submitPaymentVerification(
            UUID userId, String paymentReference, SubmitManualVerificationRequest request) {

        Payment payment = paymentRepository.findByPaymentReference(paymentReference)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "reference", paymentReference));

        if (!payment.getUserId().equals(userId)) {
            throw new BadRequestException("You do not own this payment");
        }
        if (!"MANUAL_TRANSFER".equals(payment.getPaymentChannel())) {
            throw new BadRequestException("Payment is not a manual transfer");
        }
        if ("succeeded".equals(payment.getStatus())) {
            return toVerificationSubmissionResponse(payment, "Payment already succeeded");
        }
        if ("expired".equals(payment.getStatus())) {
            return toVerificationSubmissionResponse(payment, "Payment has expired");
        }
        if (payment.getPaymentExpiresAt() != null && Instant.now().isAfter(payment.getPaymentExpiresAt())) {
            payment.setStatus("expired");
            payment.setExpiredAt(Instant.now());
            paymentRepository.save(payment);
            return toVerificationSubmissionResponse(payment, "Payment window has expired");
        }

        if (request.getSubmissionKey() != null) {
            Optional<PaymentVerification> dup = paymentVerificationRepository
                    .findByPayment_IdAndClientSubmissionKey(payment.getId(), request.getSubmissionKey());
            if (dup.isPresent()) {
                return toVerificationSubmissionResponse(payment, "Verification already submitted");
            }
        }

        paymentVerificationRepository.findActiveAttemptByPaymentId(payment.getId()).ifPresent(active -> {
            throw new BadRequestException("A verification is already in progress for this payment");
        });

        PaymentMethod method = payment.getPaymentMethodRef();
        if (method == null) {
            throw new BadRequestException("Payment has no associated method");
        }

        checkReceiptDetails(method, request.getReference(), request.getAccountSuffix(), request.getAdditionalFields());

        Map<String, Object> submissionSnapshot = new HashMap<>();
        submissionSnapshot.put("reference", request.getReference());
        submissionSnapshot.put("submitted_at", Instant.now().toString());
        if (request.getAdditionalFields() != null) {
            submissionSnapshot.put("additional_fields", request.getAdditionalFields());
        }
        payment.setVerificationSubmissionSnapshot(submissionSnapshot);
        payment = paymentRepository.save(payment);

        String verifier = verifierProvider();
        if ("VERITAS".equals(verifier)) {
            return submitToVeritas(payment, method, request);
        }
        if (!"VERIFY_ET".equals(verifier)) {
            PaymentVerification manual = PaymentVerification.builder()
                    .payment(payment)
                    .providerCode("manual_review")
                    .bankCode(method.getVerificationRail() != null ? method.getVerificationRail() : method.getCode())
                    .providerIdempotencyKey("billing-payment-" + payment.getId() + "-" + UUID.randomUUID())
                    .clientSubmissionKey(request.getSubmissionKey())
                    .requestPayload(Map.of("reference", request.getReference()))
                    .providerProcessingStatus("submitted")
                    .build();
            paymentVerificationRepository.save(manual);
            log.info("Verifier disabled (provider={}) — payment {} left for admin review", verifier, payment.getId());
            return toVerificationSubmissionResponse(payment,
                    "Your payment is pending review. You will be notified once processed.");
        }

        String bankCode = method.getProviderCode() != null ? method.getProviderCode() : method.getCode();
        Map<String, Object> bankPayload = verifyEtAdapter.buildBankPayload(
                bankCode,
                request.getReference(),
                request.getAccountSuffix(),
                request.getPhoneNumber());
        if (request.getAdditionalFields() != null) {
            bankPayload.putAll(request.getAdditionalFields());
        }

        PaymentVerification verification = PaymentVerification.builder()
                .payment(payment)
                .providerCode(VerifyEtAdapter.PROVIDER_CODE)
                .bankCode(bankCode)
                .providerIdempotencyKey("billing-payment-" + payment.getId() + "-" + UUID.randomUUID())
                .clientSubmissionKey(request.getSubmissionKey())
                .requestPayload(bankPayload)
                .providerProcessingStatus("submitted")
                .build();
        verification = paymentVerificationRepository.save(verification);

        String idempotencyKey = "billing-payment-" + payment.getId() + "-attempt-" + verification.getId();
        verification.setProviderIdempotencyKey(idempotencyKey);
        verification = paymentVerificationRepository.save(verification);

        if (!verifyEtAdapter.isConfigured()) {
            log.info("Verify.et not configured — payment {} left in verification_pending for admin review", payment.getId());
            return toVerificationSubmissionResponse(payment,
                    "Your payment is pending review. You will be notified once processed.");
        }

        String webhookUrl = buildWebhookUrl(payment);
        log.info("Payment {} submitting to Verify.et — webhookUrl={}", payment.getId(),
                webhookUrl != null ? webhookUrl : "<null — webhooks will not be received>");
        NormalizedVerifyEtResult result = verifyEtAdapter.submitVerification(bankPayload, webhookUrl, idempotencyKey);

        if (result.getRequestId() != null) {
            try {
                verification.setVerifyRequestId(UUID.fromString(result.getRequestId()));
            } catch (IllegalArgumentException ignored) { }
        }
        if (result.getRawPayload() != null) {
            verification.setInitialResponsePayload(result.getRawPayload());
        }
        verification.setProviderProcessingStatus(result.getProcessingStatus() != null ? result.getProcessingStatus() : "unknown");
        paymentVerificationRepository.save(verification);

        String failureReason = null;
        if (result.isTerminal()) {
            FinalizationResult finalization = paymentFinalizationService.applyTerminalVerification(
                    verification.getId(), result, PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);
            payment = paymentRepository.findById(payment.getId()).orElse(payment);
            failureReason = finalization.getReason();
        } else if (result.isQueued()) {
            log.info("Payment {} queued at Verify.et (requestId={}) — waiting for webhook or reconciliation",
                    payment.getId(), result.getRequestId());
        }

        return toVerificationSubmissionResponse(payment,
                resolveVerificationMessage(payment.getStatus(), result), failureReason);
    }

    /**
     * Veritas: one synchronous receipt check, then the usual finalization (amount, our receiving
     * account, receipt date, receipt not used before). Without an API key, or for a method with no
     * Veritas rail, the payment waits for admin review.
     */
    private VerificationSubmissionResponse submitToVeritas(Payment payment, PaymentMethod method,
                                                           SubmitManualVerificationRequest request) {
        String rail = method.getVerificationRail() != null ? method.getVerificationRail().trim().toUpperCase() : null;
        String accountSuffix = firstNonBlank(request.getAccountSuffix(),
                field(request.getAdditionalFields(), "account_suffix", "accountSuffix", "suffix"));
        String phone = firstNonBlank(request.getPhoneNumber(),
                field(request.getAdditionalFields(), "phone_number", "phoneNumber", "phone"));

        boolean railOk = rail != null && com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.RAILS.contains(rail);
        com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.Submission submission =
                new com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.Submission(
                        rail, request.getReference(), accountSuffix, phone);

        Map<String, Object> requestPayload = new HashMap<>();
        requestPayload.put("rail", rail);
        if (railOk) {
            com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.Call call = veritasAdapter.buildCall(submission);
            requestPayload.put("path", call.path());
            requestPayload.putAll(call.body());
        } else {
            requestPayload.put("reference", request.getReference());
        }

        PaymentVerification verification = PaymentVerification.builder()
                .payment(payment)
                .providerCode(com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.PROVIDER_CODE)
                .bankCode(rail != null ? rail : method.getCode())
                .providerIdempotencyKey("billing-payment-" + payment.getId() + "-" + UUID.randomUUID())
                .clientSubmissionKey(request.getSubmissionKey())
                .requestPayload(requestPayload)
                .providerProcessingStatus("submitted")
                .build();
        verification = paymentVerificationRepository.save(verification);

        if (!railOk || !veritasAdapter.isConfigured()) {
            log.info("Veritas {} — payment {} left in verification_pending for admin review",
                    railOk ? "not configured" : "has no rail for method " + method.getCode(), payment.getId());
            return toVerificationSubmissionResponse(payment,
                    "Your payment is pending review. You will be notified once processed.");
        }

        NormalizedVerifyEtResult result = veritasAdapter.verify(submission);
        if (result.isSuccessful()) {
            result.setSettlementAccountMatch(com.habeshadrive.theorytest.module.payment.gateway.ReceivingAccountMatcher.match(
                    result.getReceiverAccount(), result.getReceiverName(),
                    paymentSettingsService.activeAccounts(method.getId())));
        }
        if (result.getRawPayload() != null) {
            verification.setInitialResponsePayload(result.getRawPayload());
        }
        verification.setProviderProcessingStatus(result.getProcessingStatus());
        paymentVerificationRepository.save(verification);

        FinalizationResult finalization = paymentFinalizationService.applyTerminalVerification(
                verification.getId(), result, PaymentFinalizationService.ResultSource.DIRECT_RESPONSE);
        payment = paymentRepository.findById(payment.getId()).orElse(payment);
        String failureReason = finalization.getReason() != null ? finalization.getReason() : result.getErrorCode();
        boolean verifierProblem = com.habeshadrive.theorytest.module.payment.gateway.VeritasAdapter.isVerifierProblem(result.getErrorCode());

        // The receipt itself was rejected (not found, wrong format, not completed): close this attempt so it
        // does not wait in the admin queue; the learner corrects the details and submits again.
        // When Veritas itself failed, the payment stays verification_pending for an admin to check.
        if ("verification_pending".equals(payment.getStatus()) && failureReason != null && !verifierProblem) {
            payment.setStatus("failed");
            payment.setFailedAt(Instant.now());
            payment.setVerificationFailureCode(failureReason);
            payment = paymentRepository.save(payment);
        }

        String message;
        if (verifierProblem) {
            message = "We could not check your receipt right now. Our team will review it, or try again in a few minutes.";
        } else {
            message = resolveVerificationMessage(payment.getStatus(), result);
        }
        return toVerificationSubmissionResponse(payment, message, failureReason);
    }

    /** Open review requests one learner can have: enough for honest mistakes, too few to flood the review list. */
    static final int MAX_OPEN_REVIEW_REQUESTS = 3;
    /** A refused transfer can be sent for a manual check this long after it was submitted. */
    static final Duration REVIEW_REQUEST_WINDOW = Duration.ofDays(30);

    /**
     * Whether the learner may ask an admin to check this payment: a transfer with a receipt number that the
     * automatic check refused. Once an admin has decided, the answer stands.
     */
    static boolean canRequestReview(Payment p, Instant now) {
        return "MANUAL_TRANSFER".equals(p.getPaymentChannel())
                && ("failed".equals(p.getStatus()) || "expired".equals(p.getStatus()))
                && p.getReviewedAt() == null
                && p.getVerificationSubmissionSnapshot() != null
                && p.getVerificationSubmissionSnapshot().get("reference") != null
                && (p.getPaymentMethodRef() == null || !Boolean.FALSE.equals(p.getPaymentMethodRef().getSupportsManualReview()))
                && (p.getCreatedAt() == null || p.getCreatedAt().plus(REVIEW_REQUEST_WINDOW).isAfter(now));
    }

    /**
     * Sends a refused transfer to the admin review list. The receipt is not recorded on the payment (nothing
     * confirmed it), so a request cannot stop the real payer from using the receipt; approval checks reuse.
     */
    @Transactional
    public VerificationSubmissionResponse requestReview(UUID userId, String paymentReference, String note) {
        // One at a time per learner, so the limit below holds for requests sent at the same moment.
        transactionLocks.lock("review-request:" + userId);
        Payment payment = paymentRepository.findIdByPaymentReference(paymentReference)
                .flatMap(paymentRepository::lockById)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "reference", paymentReference));
        if (!payment.getUserId().equals(userId)) {
            throw new BadRequestException("You do not own this payment");
        }
        if ("review_required".equals(payment.getStatus()) || "verification_pending".equals(payment.getStatus())) {
            return toVerificationSubmissionResponse(payment, "Payment is under review");
        }
        if (!canRequestReview(payment, Instant.now())) {
            throw new BadRequestException("This payment cannot be sent for a manual check");
        }
        if (paymentRepository.countByUserIdAndStatusAndReviewRequestedAtIsNotNull(userId, "review_required")
                >= MAX_OPEN_REVIEW_REQUESTS) {
            throw new com.habeshadrive.theorytest.common.exception.TooManyRequestsException(
                    "You already have " + MAX_OPEN_REVIEW_REQUESTS + " payments waiting for a manual check");
        }
        payment.setStatus("review_required");
        payment.setReviewRequestedAt(Instant.now());
        payment.setReviewRequestNote(note == null || note.isBlank() ? null : note.trim());
        payment = paymentRepository.save(payment);
        log.info("Learner asked for a manual check of payment {} (refused: {})", payment.getId(), payment.getVerificationFailureCode());
        return toVerificationSubmissionResponse(payment, "Payment is under review");
    }

    /** Refuses details that cannot be right before anything is created or a Veritas credit is spent. */
    private void checkReceiptDetails(PaymentMethod method, String reference, String accountSuffix, Map<String, Object> fields) {
        if (!"VERITAS".equals(verifierProvider())) return;
        String problem = com.habeshadrive.theorytest.module.payment.gateway.ReceiptReference.problem(
                method.getVerificationRail(), reference,
                firstNonBlank(accountSuffix, field(fields, "account_suffix", "accountSuffix", "suffix")));
        if (problem != null) throw new ReceiptDetailsException(problem);
    }

    private String verifierProvider() {
        String p = billingProperties.getVerifier() != null ? billingProperties.getVerifier().getProvider() : null;
        return p == null || p.isBlank() ? "VERITAS" : p.trim().toUpperCase();
    }

    private String verificationMode() {
        return switch (verifierProvider()) {
            case "VERITAS" -> "veritas";
            case "VERIFY_ET" -> "verify_et";
            default -> "manual_review";
        };
    }

    private static String field(Map<String, Object> fields, String... names) {
        if (fields == null) return null;
        for (String n : names) {
            Object v = fields.get(n);
            if (v != null && !v.toString().isBlank()) return v.toString().trim();
        }
        return null;
    }

    private static String firstNonBlank(String a, String b) {
        return a != null && !a.isBlank() ? a.trim() : b;
    }

    @Transactional
    public VerificationSubmissionResponse submitVerification(UUID userId, SubmitVerificationRequest request) {
        checkReceiptDetails(validateManualPaymentMethod(request.getPaymentMethodId()),
                request.getReferenceNumber(), null, request.getVerificationData());
        CreateManualPaymentRequest createRequest = CreateManualPaymentRequest.builder()
                .subscriptionPackageId(request.getSubscriptionPackageId())
                .paymentMethodId(request.getPaymentMethodId())
                .referralCode(request.getReferralCode())
                .build();
        VerificationSubmissionResponse createResp = createManualPayment(userId, createRequest);

        if ("succeeded".equals(createResp.getStatus()) || "expired".equals(createResp.getStatus())) {
            return createResp;
        }

        SubmitManualVerificationRequest verifyRequest = SubmitManualVerificationRequest.builder()
                .reference(request.getReferenceNumber())
                .additionalFields(request.getVerificationData())
                .build();
        return submitPaymentVerification(userId, createResp.getPaymentReference(), verifyRequest);
    }

    private String resolveVerificationMessage(String status, NormalizedVerifyEtResult result) {
        return switch (status) {
            case "succeeded" -> "Payment verified successfully";
            case "expired" -> "Payment has expired";
            case "review_required" -> "Payment is under review";
            case "verification_pending" -> "Verification is being processed";
            case "failed" -> "Payment could not be verified";
            default -> "Verification submitted";
        };
    }

    private String buildWebhookUrl(Payment payment) {
        if (!verifyEtAdapter.isConfigured()) return null;
        String path = verifyEtProperties.getWebhookPath();
        if (path == null || path.isBlank()) return null;
        if (backendBaseUrl == null || backendBaseUrl.isBlank()) return null;
        String base = backendBaseUrl.endsWith("/") ? backendBaseUrl.substring(0, backendBaseUrl.length() - 1) : backendBaseUrl;
        return base + (path.startsWith("/") ? path : "/" + path);
    }

    private PaymentMethod validateManualPaymentMethod(Long id) {
        PaymentMethod m = paymentMethodRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("PaymentMethod", "id", id.toString()));
        if (!m.getIsActive()) throw new BadRequestException("Payment method is not active");
        if (!"MANUAL_TRANSFER".equals(m.getPaymentChannel()))
            throw new BadRequestException("Payment method is not a MANUAL_TRANSFER method");
        return m;
    }

    private SubscriptionPackage validateActivePackage(Long id) {
        SubscriptionPackage pkg = subscriptionPackageRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", id.toString()));
        if (!pkg.getIsActive()) throw new BadRequestException("Subscription package is not active");
        return pkg;
    }

    private Jurisdiction resolveJurisdiction(SubscriptionPackage pkg, PaymentMethod method) {
        Jurisdiction j = jurisdictionRepository.findById(pkg.getJurisdictionId())
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "id", pkg.getJurisdictionId().toString()));
        if (!method.getJurisdictionId().equals(j.getId()))
            throw new BadRequestException("Payment method does not belong to the package's jurisdiction");
        return j;
    }

    private Map<String, Object> buildInstructionSnapshot(PaymentMethod method) {
        if (method.getPaymentInstructions() == null) return null;
        Map<String, Object> snap = new HashMap<>();
        snap.put("method_code", method.getCode());
        snap.put("method_name", method.getDisplayName());
        snap.put("instructions", method.getPaymentInstructions());
        return snap;
    }

    private VerificationSubmissionResponse toVerificationSubmissionResponse(Payment payment, String message) {
        return toVerificationSubmissionResponse(payment, message, payment.getVerificationFailureCode());
    }

    private VerificationSubmissionResponse toVerificationSubmissionResponse(Payment payment, String message, String failureReason) {
        return VerificationSubmissionResponse.builder()
                .paymentId(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .status(payment.getStatus())
                .paymentChannel(payment.getPaymentChannel())
                .paymentMethodCode(payment.getPaymentMethodRef() != null ? payment.getPaymentMethodRef().getCode() : null)
                .paymentMethodDisplayName(payment.getPaymentMethodRef() != null ? payment.getPaymentMethodRef().getDisplayName() : null)
                .amountMinor(payment.getAmountMinor())
                .currency(payment.getCurrency())
                .verificationMode(payment.getVerificationMode())
                .submittedAt(Instant.now())
                .message(message)
                .failureReason(failureReason)
                .canRequestReview(canRequestReview(payment, Instant.now()))
                .build();
    }

    // ========== Get Payment Detail ==========

    @Transactional(readOnly = true)
    public PaymentDetailResponse getPaymentDetail(UUID userId, Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "id", paymentId.toString()));

        if (!payment.getUserId().equals(userId)) {
            throw new BadRequestException("You do not own this payment");
        }

        return toPaymentDetailResponse(payment);
    }

    @Transactional(readOnly = true)
    public PaymentDetailResponse getPaymentByReference(UUID userId, String paymentReference) {
        Payment payment = paymentRepository.findByPaymentReference(paymentReference)
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "reference", paymentReference));

        if (!payment.getUserId().equals(userId)) {
            throw new BadRequestException("You do not own this payment");
        }

        return toPaymentDetailResponse(payment);
    }

    /**
     * CONTRACT §8 status poll: {@code GET /billing/payments/{reference}} (a numeric value is read as the id).
     * An open ArifPay payment is re-checked with the gateway first (at most every few seconds), so the
     * client sees success even when the notify callback cannot reach this server.
     */
    public PaymentDetailResponse getPaymentStatus(UUID userId, String idOrReference) {
        // Up to 18 digits is an id (fits a long); a longer number is looked up as a reference, not a crash.
        boolean numericId = !idOrReference.isEmpty() && idOrReference.length() <= 18
                && idOrReference.chars().allMatch(Character::isDigit);
        Payment payment = (numericId
                ? paymentRepository.findById(Long.parseLong(idOrReference))
                : paymentRepository.findByPaymentReference(idOrReference))
                .orElseThrow(() -> new ResourceNotFoundException("Payment", "reference", idOrReference));
        if (!payment.getUserId().equals(userId)) {
            throw new BadRequestException("You do not own this payment");
        }
        if (ArifPayPaymentService.isArifPay(payment)
                && ("pending".equals(payment.getStatus()) || "initiated".equals(payment.getStatus()))) {
            try {
                arifPayPaymentService.refresh(payment, true);
            } catch (Exception e) {
                log.warn("ArifPay refresh for {} failed: {}", payment.getPaymentReference(), e.getMessage());
            }
        }
        Long id = payment.getId();
        return transactionTemplate.execute(st -> toPaymentDetailResponse(paymentRepository.findById(id).orElseThrow()));
    }

    // ========== Get Payment History ==========

    @Transactional(readOnly = true)
    public List<PaymentDetailResponse> getPaymentHistory(UUID userId, Long jurisdictionId) {
        var page = org.springframework.data.domain.PageRequest.of(0, 100);
        // Without a jurisdiction, all of the user's payments (a null id used to match nothing).
        return (jurisdictionId == null
                        ? paymentRepository.findByUserId(userId, page)
                        : paymentRepository.findByUserIdAndJurisdiction_Id(userId, jurisdictionId, page))
                .stream()
                .map(this::toPaymentDetailResponse)
                .collect(Collectors.toList());
    }

    // ========== Private Helpers ==========

    private CreatePaymentResponse toCreatePaymentResponse(Payment payment, PaymentMethod method, String checkoutUrl) {
        return CreatePaymentResponse.builder()
                .paymentId(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .status(payment.getStatus())
                .paymentChannel(payment.getPaymentChannel())
                .paymentMethodCode(method != null ? method.getCode() : null)
                .amountMinor(payment.getAmountMinor())
                .currency(payment.getCurrency())
                .subscriptionPeriodSnapshot(payment.getSubscriptionPeriodSnapshot())
                .durationMonthsSnapshot(payment.getDurationMonthsSnapshot())
                .durationDaysSnapshot(payment.getDurationDaysSnapshot())
                .paymentInstructions(method != null ? method.getPaymentInstructions() : null)
                .checkoutUrl(checkoutUrl)
                .method(payment.getCheckoutMethod())
                .gatewayReference(payment.getGatewayReference())
                .paymentExpiresAt(payment.getPaymentExpiresAt())
                .verificationParams(method != null ? method.getVerificationParams() : null)
                .build();
    }

    private PaymentDetailResponse toPaymentDetailResponse(Payment payment) {
        PaymentDetailResponse.PaymentDetailResponseBuilder builder = PaymentDetailResponse.builder()
                .id(payment.getId())
                .paymentReference(payment.getPaymentReference())
                .status(payment.getStatus())
                .paymentChannel(payment.getPaymentChannel())
                .amountMinor(payment.getAmountMinor())
                .referralCode(payment.getReferralCode())
                .listAmountMinor(payment.getListAmountMinor())
                .referralDiscountMinor(payment.getReferralDiscountMinor())
                .currency(payment.getCurrency())
                .subscriptionPeriodSnapshot(payment.getSubscriptionPeriodSnapshot())
                .durationMonthsSnapshot(payment.getDurationMonthsSnapshot())
                .durationDaysSnapshot(payment.getDurationDaysSnapshot())
                .gatewayReference(payment.getGatewayReference())
                .providerTransactionId(payment.getProviderTransactionId())
                .verificationMode(payment.getVerificationMode())
                .method(payment.getCheckoutMethod())
                .checkoutUrl(checkoutUrlOf(payment))
                .failureReason(payment.getVerificationFailureCode())
                .canRequestReview(canRequestReview(payment, Instant.now()))
                .paymentExpiresAt(payment.getPaymentExpiresAt())
                .paidAt(payment.getPaidAt())
                .failedAt(payment.getFailedAt())
                .refundedAt(payment.getRefundedAt())
                .createdAt(payment.getCreatedAt())
                .updatedAt(payment.getUpdatedAt());

        if (payment.getPaymentMethodRef() != null) {
            builder.paymentMethodCode(payment.getPaymentMethodRef().getCode())
                    .paymentMethodDisplayName(payment.getPaymentMethodRef().getDisplayName())
                    .paymentInstructions(payment.getPaymentMethodRef().getPaymentInstructions())
                    .verificationParams(payment.getPaymentMethodRef().getVerificationParams());
        }

        if (payment.getEntitlement() != null) {
            builder.entitlementId(payment.getEntitlement().getId())
                    .entitlementStatus(payment.getEntitlement().getStatus())
                    .entitlementStartsAt(payment.getEntitlement().getStartsAt())
                    .entitlementExpiresAt(payment.getEntitlement().getExpiresAt());
        }

        return builder.build();
    }

    private SubscriptionPackageResponse toSubscriptionPackageResponse(SubscriptionPackage pkg) {
        return subscriptionPackagePublicService.toResponse(pkg);
    }

    private String generatePaymentReference() {
        return "PAY-" + System.currentTimeMillis() + "-" +
                UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}
