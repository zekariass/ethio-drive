package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import com.habeshadrive.theorytest.module.payment.domain.Entitlement;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.domain.PaymentProvider;
import com.habeshadrive.theorytest.module.payment.domain.PaymentVerification;
import com.habeshadrive.theorytest.module.payment.domain.SaleType;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.gateway.ConfirmationHistory;
import com.habeshadrive.theorytest.module.payment.gateway.NormalizedVerifyEtResult;
import com.habeshadrive.theorytest.module.payment.gateway.SettlementAccountMatch;
import com.habeshadrive.theorytest.module.payment.repository.EntitlementRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.payment.repository.PaymentVerificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentFinalizationService {

    private final PaymentRepository paymentRepository;
    private final PaymentVerificationRepository paymentVerificationRepository;
    private final EntitlementRepository entitlementRepository;
    private final BillingProperties billingProperties;
    private final TransactionLocks transactionLocks;
    private final ReceiptGuard receiptGuard;
    private final BillingSettings billingSettings;
    private final com.habeshadrive.theorytest.module.referral.service.ReferralService referralService;

    public enum ResultSource { DIRECT_RESPONSE, WEBHOOK, POLLER }

    @Transactional
    public FinalizationResult applyTerminalVerification(
            Long verificationId,
            NormalizedVerifyEtResult result,
            ResultSource source) {

        // Step 1: Lock verification and payment rows for the duration of the transaction
        PaymentVerification verification = paymentVerificationRepository.lockById(verificationId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "PaymentVerification not found: " + verificationId));

        Payment payment = paymentRepository.lockById(verification.getPayment().getId())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Payment not found: " + verification.getPayment().getId()));

        // Step 2: Guard terminal payment statuses — never re-enter a closed payment
        switch (payment.getStatus()) {
            case "succeeded" -> {
                log.info("Verification {} / payment {} already succeeded — idempotent exit", verificationId, payment.getId());
                return FinalizationResult.alreadyApplied();
            }
            case "expired" -> {
                log.info("Payment {} already expired — rejecting verification {}", payment.getId(), verificationId);
                return FinalizationResult.expired("payment_already_expired");
            }
            case "failed" -> {
                log.info("Payment {} already failed — rejecting verification {}", payment.getId(), verificationId);
                return FinalizationResult.failed("payment_already_failed");
            }
            case "review_required" -> {
                log.info("Payment {} under manual review — rejecting verification {}", payment.getId(), verificationId);
                return FinalizationResult.reviewRequired("payment_under_review");
            }
            default -> { /* verification_pending / pending — continue */ }
        }
        if (verification.isTerminalApplied()) {
            log.info("Verification {} already finalized — idempotent exit", verificationId);
            return FinalizationResult.alreadyApplied();
        }

        // Step 13: Persist latest result for full audit before any decision
        persistLatestResult(verification, result, source);

        // Step 3: Not terminal yet — keep pending, store requestId
        if (!result.isTerminal()) {
            verification.setProviderProcessingStatus(result.getProcessingStatus());
            paymentVerificationRepository.save(verification);
            return FinalizationResult.pending();
        }

        Instant dbNow = Instant.now();

        // Step 3: Provider-reported failure — log attempt, leave payment retryable
        if (!result.isSuccessful()) {
            finalizeRetryable(verification, dbNow,
                    result.getProcessingStatus() != null ? result.getProcessingStatus() : "failed",
                    result.getErrorCode());
            log.info("Verification {} provider_failure (status={}, errorCode={}) — payment {} stays pending",
                    verificationId, result.getStatus(), result.getErrorCode(), payment.getId());
            return FinalizationResult.retryableFailure(result.getErrorCode());
        }

        // Steps 9 + 10: Timestamp and checkout-deadline checks
        ExpiryDecision expiry = evaluateExpiry(payment, verification, result.getProviderTransactionAt(), dbNow);
        if (expiry.isExpired()) {
            finalizeExpired(payment, verification, expiry.getReason(), dbNow);
            return FinalizationResult.expired(expiry.getReason());
        }
        if (expiry.requiresReview()) {
            finalizeReview(payment, verification, expiry.getReason(), Map.of(),
                    ReceiptGuard.normalise(result.canonicalTransactionId()));
            return FinalizationResult.reviewRequired(expiry.getReason());
        }

        // Steps 4, 8: Amount / settlement / currency — fail the payment without claiming the receipt
        // so the user can start a new payment (correct package or correct bank account) and reuse the same receipt
        String failedPolicy = checkFailedPolicy(payment, result);
        if (failedPolicy != null) {
            finalizeFailedPolicy(payment, verification, failedPolicy, dbNow);
            log.info("Verification {} policy failure={} — payment {} failed, receipt unclaimed",
                    verificationId, failedPolicy, payment.getId());
            return FinalizationResult.failed(failedPolicy);
        }

        // Steps 4, 5: Other retryable policy checks — keep payment in verification_pending so user can resubmit
        String retryableFailure = checkRetryablePolicy(payment, verification, result);
        if (retryableFailure != null) {
            finalizeRetryable(verification, dbNow, "completed", retryableFailure);
            log.info("Verification {} retryable policy failure={} — payment {} stays pending",
                    verificationId, retryableFailure, payment.getId());
            return FinalizationResult.retryableFailure(retryableFailure);
        }

        // Permanent policy check — requires admin review
        String permanentFailure = checkPermanentPolicy(result);
        if (permanentFailure != null) {
            finalizeReview(payment, verification, permanentFailure, Map.of(),
                    ReceiptGuard.normalise(result.canonicalTransactionId()));
            return FinalizationResult.reviewRequired(permanentFailure);
        }

        // Receiver matched only weakly (e.g. by name): money probably reached us, but an admin confirms
        SettlementAccountMatch weak = result.getSettlementAccountMatch();
        if (weak != null && Boolean.TRUE.equals(weak.getRequiresReview())) {
            String reason = weak.getReason() != null ? weak.getReason() : "settlement_needs_review";
            finalizeReview(payment, verification, reason, Map.of(),
                    ReceiptGuard.normalise(result.canonicalTransactionId()));
            return FinalizationResult.reviewRequired(reason);
        }

        // Step 6: Validate normalized receipt identifier
        String canonicalTxId = ReceiptGuard.normalise(result.canonicalTransactionId());
        if (canonicalTxId == null) {
            finalizeRetryable(verification, dbNow, "completed", "missing_receipt_identifier");
            return FinalizationResult.retryableFailure("missing_receipt_identifier");
        }

        // Step 7: Receipt ownership. The claim (provider_transaction_id) is only written at commit, so two
        // learners sending the same receipt at the same moment would both pass a plain check and the second
        // would fail at commit with a unique-index error. The receipt lock makes the second one wait here;
        // its check then sees the first claim and sends the payment to admin review. A receipt held by a
        // payment under review counts too, as does one an admin approved before receipts were recorded.
        Long paymentMethodId = ReceiptGuard.methodId(payment);
        if (paymentMethodId != null) {
            Optional<Payment> existingHolder = receiptGuard.lockAndFindOther(paymentMethodId, canonicalTxId, payment.getId());
            if (existingHolder.isPresent()) {
                Payment other = existingHolder.get();
                String receiptFailure = classifyReceiptConflict(other);
                finalizeReview(payment, verification, receiptFailure,
                        Map.of("conflictingPaymentId", other.getId()), null);
                return FinalizationResult.reviewRequired(receiptFailure);
            }
        }

        // Step 11: Claim receipt, finalize payment, create entitlement. The receipt lock above (held until
        // commit) means no other transaction can claim this receipt in between; the unique index
        // ux_payments_method_reference remains the last line of defence.
        payment.setProviderTransactionId(canonicalTxId);
        payment.setGatewayReference(result.getRequestId());
        recordReceived(payment, toMinorExact(result.effectiveSettledAmount())); // checked in checkFailedPolicy
        payment.setStatus("succeeded");
        payment.setPaidAt(dbNow);
        payment.setVerificationCompletedAt(dbNow);

        verification.setCanonicalTransactionId(canonicalTxId);
        verification.setTerminalOutcome("auto_succeeded");
        verification.setTerminalAppliedAt(dbNow);
        verification.setCompletedAt(dbNow);
        verification.setProviderProcessingStatus("completed");

        // Step 12: Create or renew entitlement
        Entitlement entitlement = activateOrExtendEntitlement(payment, dbNow);
        payment.setEntitlement(entitlement);

        paymentRepository.save(payment);
        paymentVerificationRepository.save(verification);

        log.info("Payment {} succeeded — entitlement {}, txId={}", payment.getId(), entitlement.getId(), canonicalTxId);
        return FinalizationResult.succeeded();
    }

    /**
     * Applies a status the online gateway itself reported (ArifPay). Callers must only pass a status
     * fetched from the gateway, never one taken from an unsigned webhook body. Idempotent:
     * a payment that already succeeded is left alone.
     * <ul>
     *   <li>succeeded: payment succeeded + entitlement created/extended (also from expired/failed,
     *       because the money was taken), unless the reported amount is less than the price → review_required;</li>
     *   <li>failed / expired: only an open (initiated/pending) payment changes;</li>
     *   <li>anything else: stays pending; only last_gateway_check_at is updated.</li>
     * </ul>
     */
    @Transactional
    public FinalizationResult applyOnlineGatewayResult(
            Long paymentId,
            com.habeshadrive.theorytest.module.payment.gateway.OnlinePaymentGatewayAdapter.GatewayPaymentStatus status,
            PaymentProvider provider) {
        Payment payment = paymentRepository.lockById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Payment not found: " + paymentId));
        Instant now = Instant.now();
        if ("succeeded".equals(payment.getStatus())) {
            return FinalizationResult.alreadyApplied();
        }
        payment.setLastGatewayCheckAt(now);
        String s = status != null && status.getStatus() != null ? status.getStatus() : "pending";
        boolean open = "initiated".equals(payment.getStatus()) || "pending".equals(payment.getStatus());

        switch (s) {
            case "succeeded" -> {
                if ("review_required".equals(payment.getStatus()) || "refunded".equals(payment.getStatus())) {
                    paymentRepository.save(payment);
                    return FinalizationResult.reviewRequired("payment_under_review");
                }
                if (status.getAmountMinor() != null && status.getAmountMinor() < payment.getAmountMinor()) {
                    payment.setStatus("review_required");
                    payment.setVerificationFailureCode("amount_mismatch");
                    payment.setVerificationFailureDetails(Map.of(
                            "expectedMinor", payment.getAmountMinor(), "reportedMinor", status.getAmountMinor()));
                    payment.setVerificationCompletedAt(now);
                    paymentRepository.save(payment);
                    log.warn("Payment {} gateway amount {} < expected {} — review required",
                            payment.getId(), status.getAmountMinor(), payment.getAmountMinor());
                    return FinalizationResult.reviewRequired("amount_mismatch");
                }
                String txId = status.getProviderTransactionId();
                if (txId != null && !txId.isBlank() && payment.getPaymentMethodRef() != null) {
                    Optional<Payment> holder = paymentRepository.findByProviderTransactionIdAndPaymentMethodRef_Id(
                            txId, payment.getPaymentMethodRef().getId());
                    if (holder.isPresent() && !holder.get().getId().equals(payment.getId())) {
                        log.warn("Gateway transaction {} already belongs to payment {} — storing none on {}",
                                txId, holder.get().getId(), payment.getId());
                        txId = null;
                    }
                }
                if (txId != null && !txId.isBlank()) {
                    payment.setProviderTransactionId(txId.length() > 255 ? txId.substring(0, 255) : txId);
                }
                if (status.getAmountMinor() != null) recordReceived(payment, status.getAmountMinor());
                payment.setStatus("succeeded");
                payment.setPaidAt(now);
                payment.setVerificationCompletedAt(now);
                payment.setVerificationFailureCode(null);
                Long jurisdictionId = payment.getJurisdiction() != null ? payment.getJurisdiction().getId() : null;
                Entitlement entitlement = activateOrExtendEntitlementForJurisdiction(payment, jurisdictionId, now, provider);
                payment.setEntitlement(entitlement);
                paymentRepository.save(payment);
                log.info("Payment {} succeeded via {} (gateway status {}) — entitlement {}",
                        payment.getId(), provider, status.getRawStatus(), entitlement.getId());
                return FinalizationResult.succeeded();
            }
            case "failed" -> {
                if (open) {
                    payment.setStatus("failed");
                    payment.setFailedAt(now);
                    payment.setVerificationFailureCode(truncate("gateway_" + status.getRawStatus(), 80));
                }
                paymentRepository.save(payment);
                return FinalizationResult.failed("gateway_failed");
            }
            case "expired" -> {
                if (open) {
                    payment.setStatus("expired");
                    payment.setExpiredAt(now);
                    payment.setVerificationFailureCode("gateway_expired");
                }
                paymentRepository.save(payment);
                return FinalizationResult.expired("gateway_expired");
            }
            default -> {
                paymentRepository.save(payment);
                return FinalizationResult.pending();
            }
        }
    }

    /** Marks an open online payment expired (reconciliation gave up). No-op for any other status. */
    @Transactional
    public boolean expireOpenOnlinePayment(Long paymentId, String reason) {
        Payment payment = paymentRepository.lockById(paymentId).orElse(null);
        if (payment == null) return false;
        if (!"initiated".equals(payment.getStatus()) && !"pending".equals(payment.getStatus())) return false;
        Instant now = Instant.now();
        payment.setStatus("expired");
        payment.setExpiredAt(now);
        payment.setVerificationFailureCode(reason);
        payment.setLastGatewayCheckAt(now);
        paymentRepository.save(payment);
        log.info("Payment {} expired: {}", paymentId, reason);
        return true;
    }

    private static String truncate(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }

    @Transactional
    public Entitlement finalizePayment(Payment payment,
                                       com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction jurisdiction,
                                       SubscriptionPackage subscriptionPackage) {
        if (payment.getEntitlement() != null) {
            log.info("Payment {} already linked to entitlement {} — skipping",
                    payment.getId(), payment.getEntitlement().getId());
            return payment.getEntitlement();
        }
        if (!"succeeded".equals(payment.getStatus())) {
            throw new IllegalStateException(
                    "Cannot finalize payment " + payment.getId() + " with status " + payment.getStatus());
        }

        Instant now = Instant.now();
        Entitlement entitlement = activateOrExtendEntitlementForJurisdiction(
                payment, jurisdiction.getId(), now);
        payment.setEntitlement(entitlement);
        payment.setPaidAt(now);
        paymentRepository.save(payment);
        return entitlement;
    }

    /** Birr to santim; throws ArithmeticException for a fraction of a santim. */
    private static long toMinorExact(BigDecimal birr) {
        return birr.setScale(2, RoundingMode.UNNECESSARY).movePointRight(2).longValueExact();
    }

    /** Records what was received when it is more than the price (null = exactly the price); reports count it. */
    private static void recordReceived(Payment payment, long receivedMinor) {
        boolean more = receivedMinor > payment.getAmountMinor();
        payment.setReceivedAmountMinor(more ? receivedMinor : null);
        if (more) {
            log.info("Payment {} overpaid: price={} received={}", payment.getId(), payment.getAmountMinor(), receivedMinor);
        }
    }

    private String checkFailedPolicy(Payment payment, NormalizedVerifyEtResult result) {
        // Step 8: Currency — only ETB accepted
        String currency = result.getCurrency();
        if (currency == null || currency.isBlank()) currency = "ETB";
        if (!"ETB".equalsIgnoreCase(currency)) {
            return "wrong_currency";
        }

        // Step 8: At least the price this learner owes (amount_minor: after any sale or referral discount).
        // More than the price is accepted; the amount received is recorded when the payment succeeds.
        BigDecimal settledAmount = result.effectiveSettledAmount();
        if (settledAmount == null) {
            return "missing_settled_amount";
        }
        long settledMinor;
        try {
            settledMinor = toMinorExact(settledAmount);
        } catch (ArithmeticException ex) {
            return "amount_imprecise";
        }
        if (settledMinor < payment.getAmountMinor()) {
            log.warn("Amount too low: price={} settled={} for payment {}",
                    payment.getAmountMinor(), settledMinor, payment.getId());
            return "amount_mismatch";
        }

        // Step 4: Settlement destination — Verify.et is authoritative
        SettlementAccountMatch sam = result.getSettlementAccountMatch();
        if (sam == null) {
            return "missing_settlement_match";
        }
        if (!Boolean.TRUE.equals(sam.getMatched())) {
            return "wrong_receiver_account";
        }
        if (Boolean.TRUE.equals(sam.getRequiresReview())) {
            return null; // weak match (name only): handled as admin review after the other checks
        }
        if (Boolean.TRUE.equals(sam.getAmbiguous())) {
            return "settlement_ambiguous";
        }
        if (!sam.isStrictlyMatched()) {
            return "settlement_confidence_insufficient";
        }

        return null;
    }

    private String checkRetryablePolicy(Payment payment, PaymentVerification verification,
                                         NormalizedVerifyEtResult result) {
        // Step 5: Bank match — user can resubmit with a different receipt for the correct bank
        String frozenBank = verification.getBankCode() != null
                ? verification.getBankCode().toLowerCase().replace("_", "") : null;
        String resultBank = result.getBank() != null
                ? result.getBank().toLowerCase().replace("_", "") : null;
        if (frozenBank != null && !frozenBank.equals(resultBank)) {
            return "bank_mismatch";
        }

        return null;
    }

    private String checkPermanentPolicy(NormalizedVerifyEtResult result) {
        // Receipt confirmed before on the Verify.et platform — security/fraud concern
        ConfirmationHistory ch = result.getConfirmationHistory();
        if (ch != null && ch.indicatesPriorConfirmation()) {
            return "duplicate_receipt_confirmed_before";
        }
        return null;
    }

    private String classifyReceiptConflict(Payment other) {
        if ("succeeded".equals(other.getStatus())) return "duplicate_receipt_consumed";
        if ("verification_pending".equals(other.getStatus()) || "review_required".equals(other.getStatus())) {
            return "receipt_already_processing";
        }
        return "duplicate_receipt_prior_payment";
    }

    private void finalizeRetryable(PaymentVerification verification, Instant dbNow,
                                    String processingStatus, String errorCode) {
        verification.setProviderProcessingStatus(processingStatus != null ? processingStatus : "failed");
        verification.setTerminalOutcome("retryable_failure");
        verification.setTerminalAppliedAt(dbNow);
        verification.setCompletedAt(dbNow);
        if (errorCode != null) verification.setErrorCode(errorCode);
        paymentVerificationRepository.save(verification);
    }

    private ExpiryDecision evaluateExpiry(Payment payment, PaymentVerification verification,
                                           Instant providerTransactionAt, Instant dbNow) {
        // Step 10: Checkout deadline
        if (payment.getPaymentExpiresAt() != null && !dbNow.isBefore(payment.getPaymentExpiresAt())) {
            return ExpiryDecision.expired("payment_deadline_elapsed");
        }
        if (payment.getPaymentExpiresAt() != null
                && !verification.getCreatedAt().isBefore(payment.getPaymentExpiresAt())) {
            return ExpiryDecision.expired("verification_submitted_after_deadline");
        }

        // Transfer timestamp must be present and valid
        if (providerTransactionAt == null) {
            return ExpiryDecision.review("missing_provider_transaction_timestamp");
        }

        // Transfer must not be too old: now - providerTransactionTime <= max-transfer-age-hours
        Duration maxAge = Duration.ofHours(billingSettings.maxTransferAgeHours());
        if (!dbNow.isBefore(providerTransactionAt.plus(maxAge))) {
            return ExpiryDecision.expired("transfer_too_old");
        }

        // Transfer must not be materially in the future (5-min clock-skew allowance)
        Duration clockSkew = Duration.ofMinutes(5);
        if (providerTransactionAt.isAfter(dbNow.plus(clockSkew))) {
            return ExpiryDecision.review("provider_timestamp_in_future");
        }

        return ExpiryDecision.valid();
    }

    /** Which verifier a manual transfer went through (for the entitlement's provider column). */
    private static PaymentProvider transferProvider(Payment payment) {
        return "veritas".equalsIgnoreCase(payment.getVerificationMode()) ? PaymentProvider.VERITAS : PaymentProvider.VERIFY_ET;
    }

    /** End of a paid period: N days for an N_DAY package, otherwise N calendar months (UTC). */
    static Instant periodEnd(Instant from, Short months, Short days) {
        return days != null
                ? from.plus(java.time.Duration.ofDays(days))
                : from.atZone(ZoneOffset.UTC).plusMonths(months).toInstant();
    }

    private Entitlement activateOrExtendEntitlement(Payment payment, Instant paidAt) {
        Long jurisdictionId = payment.getJurisdiction() != null ? payment.getJurisdiction().getId() : null;
        return activateOrExtendEntitlementForJurisdiction(payment, jurisdictionId, paidAt, transferProvider(payment));
    }

    private Entitlement activateOrExtendEntitlementForJurisdiction(
            Payment payment, Long jurisdictionId, Instant paidAt) {
        return activateOrExtendEntitlementForJurisdiction(payment, jurisdictionId, paidAt, transferProvider(payment));
    }

    private Entitlement activateOrExtendEntitlementForJurisdiction(
            Payment payment, Long jurisdictionId, Instant paidAt, PaymentProvider provider) {

        Short durationMonths = payment.getDurationMonthsSnapshot();
        Short durationDays = payment.getDurationDaysSnapshot();
        boolean isLifetime = "LIFETIME".equals(payment.getSubscriptionPeriodSnapshot())
                || (durationMonths == null && durationDays == null);

        // Two payments of one user finishing at the same moment must not both extend from the same expiry
        // (or both create a first entitlement): the second waits here and then reads the first one's result.
        transactionLocks.lock("entitlement:" + payment.getUserId() + ":" + jurisdictionId);
        // Every success route passes here (receipt, admin approval, online gateway), under the user's lock.
        referralService.onPaymentSucceeded(payment);

        Entitlement existing = (jurisdictionId != null)
                ? entitlementRepository.findActiveEntitlementIgnoringExpiration(payment.getUserId(), jurisdictionId)
                        .orElse(null)
                : null;

        // An active lifetime entitlement is never shortened by a later time-limited purchase,
        // and a second lifetime purchase just links to the existing one.
        boolean existingIsLifetime = existing != null
                && ("lifetime".equalsIgnoreCase(existing.getPurchaseType()) || existing.getExpiresAt() == null);
        if (existingIsLifetime) {
            log.warn("User {} already holds lifetime entitlement {}; payment {} ({}) is linked to it unchanged",
                    payment.getUserId(), existing.getId(), payment.getId(), payment.getSubscriptionPeriodSnapshot());
            return existing;
        }

        Instant startsAt;
        Instant currentPeriodStart;
        Instant currentPeriodEnd;
        Instant expiresAt;

        if (existing != null && !isLifetime) {
            Instant renewalStart = (existing.getExpiresAt() != null && existing.getExpiresAt().isAfter(paidAt))
                    ? existing.getExpiresAt()
                    : paidAt;
            currentPeriodStart = renewalStart;
            currentPeriodEnd = periodEnd(renewalStart, durationMonths, durationDays);
            expiresAt = currentPeriodEnd;
            startsAt = existing.getStartsAt();

            existing.setCurrentPeriodStart(currentPeriodStart);
            existing.setCurrentPeriodEnd(currentPeriodEnd);
            existing.setExpiresAt(expiresAt);
            existing.setStatus("active");
            existing.setSubscriptionPackage(payment.getSubscriptionPackage());
            existing.setProvider(provider);
            existing.setAmount(payment.getSubscriptionPackage() != null
                    && payment.getSubscriptionPackage().getAmountMajor() != null
                    ? BigDecimal.valueOf(payment.getSubscriptionPackage().getAmountMajor()) : null);
            existing.setCurrency(payment.getCurrency());
            existing.setBillingPeriod(payment.getSubscriptionPeriodSnapshot());
            return entitlementRepository.save(existing);
        }

        startsAt = paidAt;
        currentPeriodStart = paidAt;
        if (isLifetime) {
            currentPeriodEnd = null;
            expiresAt = null;
        } else {
            currentPeriodEnd = periodEnd(paidAt, durationMonths, durationDays);
            expiresAt = currentPeriodEnd;
        }

        if (existing != null) {
            existing.setStatus("expired");
            existing.setAutoRenew(false);
            // Written now, not at commit: the new row's INSERT runs immediately (IDENTITY id), and while the
            // old row is still 'active' it breaks the one-active-entitlement unique index.
            entitlementRepository.saveAndFlush(existing);
        }

        SubscriptionPackage pkg = payment.getSubscriptionPackage();
        Map<String, Object> pkgDetails = new HashMap<>();
        String localCode = (pkg != null) ? pkg.getCode() : null;

        Entitlement entitlement = Entitlement.builder()
                .userId(payment.getUserId())
                .jurisdiction(payment.getJurisdiction())
                .subscriptionPackage(pkg)
                .provider(provider)
                .purchaseType(isLifetime ? "lifetime" : "subscription")
                .billingPeriod(payment.getSubscriptionPeriodSnapshot())
                .status("active")
                .autoRenew(false)
                .startsAt(startsAt)
                .expiresAt(expiresAt)
                .currentPeriodStart(currentPeriodStart)
                .currentPeriodEnd(currentPeriodEnd)
                .amount(pkg != null && pkg.getAmountMajor() != null
                        ? BigDecimal.valueOf(pkg.getAmountMajor()) : null)
                .currency(payment.getCurrency())
                .localPriceCode(localCode)
                .saleTypeApplied(SaleType.NONE)
                .saleAmount(BigDecimal.ZERO)
                .build();

        return entitlementRepository.save(entitlement);
    }

    private void finalizeFailedPolicy(Payment payment, PaymentVerification verification,
                                       String reason, Instant dbNow) {
        payment.setStatus("failed");
        payment.setVerificationFailureCode(reason);
        payment.setVerificationCompletedAt(dbNow);
        // provider_transaction_id intentionally NOT set — receipt stays unclaimed and reusable
        paymentRepository.save(payment);

        verification.setProviderProcessingStatus("completed");
        verification.setTerminalOutcome("failed");
        verification.setTerminalAppliedAt(dbNow);
        verification.setCompletedAt(dbNow);
        verification.setErrorCode(reason);
        paymentVerificationRepository.save(verification);
        log.info("Payment {} failed (amount policy), reason={} — receipt unclaimed", payment.getId(), reason);
    }

    private void finalizeExpired(Payment payment, PaymentVerification verification,
                                  String reason, Instant dbNow) {
        payment.setStatus("expired");
        payment.setExpiredAt(dbNow);
        payment.setVerificationFailureCode(reason);
        payment.setVerificationCompletedAt(dbNow);
        paymentRepository.save(payment);

        verification.setProviderProcessingStatus("completed");
        verification.setTerminalOutcome("expired");
        verification.setTerminalAppliedAt(dbNow);
        verification.setCompletedAt(dbNow);
        verification.setErrorCode(reason);
        paymentVerificationRepository.save(verification);
        log.info("Payment {} expired, reason={}", payment.getId(), reason);
    }

    /**
     * Sends the payment to admin review. {@code receiptId}, when known and not held by another payment,
     * is recorded on the payment, so the same receipt cannot pass for a second payment while this one waits.
     */
    private void finalizeReview(Payment payment, PaymentVerification verification,
                                 String reason, Map<String, Object> details, String receiptId) {
        Instant now = Instant.now();
        if (receiptId != null && receiptGuard.claimIfFree(payment, receiptId)) {
            verification.setCanonicalTransactionId(receiptId);
        }
        payment.setStatus("review_required");
        payment.setVerificationFailureCode(reason);
        payment.setVerificationFailureDetails(details.isEmpty() ? null : details);
        payment.setVerificationCompletedAt(now);
        paymentRepository.save(payment);

        verification.setProviderProcessingStatus("completed");
        verification.setTerminalOutcome("review_required");
        verification.setTerminalAppliedAt(now);
        verification.setCompletedAt(now);
        verification.setErrorCode(reason);
        paymentVerificationRepository.save(verification);
        log.info("Payment {} requires review, reason={}", payment.getId(), reason);
    }

    private void persistLatestResult(PaymentVerification verification,
                                     NormalizedVerifyEtResult result, ResultSource source) {
        if (result.getRawPayload() != null) {
            verification.setLatestResultPayload(result.getRawPayload());
        }
        if (result.getRequestId() != null && verification.getVerifyRequestId() == null) {
            try {
                verification.setVerifyRequestId(java.util.UUID.fromString(result.getRequestId()));
            } catch (IllegalArgumentException ignored) { }
        }
        verification.setProviderStatus(result.getStatus());
        verification.setProviderVerified(result.getVerified());
        if (result.getSettlementAccountMatch() != null) {
            SettlementAccountMatch sam = result.getSettlementAccountMatch();
            verification.setSettlementMatched(sam.getMatched());
            verification.setSettlementAmbiguous(sam.getAmbiguous());
            verification.setSettlementMatchConfidence(sam.getMatchConfidence());
            verification.setSettlementMatchReason(sam.getReason());
        }
        verification.setVerifiedAmountMinor(result.effectiveSettledAmount() != null
                ? toMinorUnits(result.effectiveSettledAmount()) : null);
        verification.setVerifiedCurrency(result.getCurrency());
        verification.setProviderTransactionAt(result.getProviderTransactionAt());
        paymentVerificationRepository.save(verification);
    }

    private Long toMinorUnits(BigDecimal major) {
        try {
            return major.setScale(2, RoundingMode.UNNECESSARY).movePointRight(2).longValueExact();
        } catch (ArithmeticException e) {
            return null;
        }
    }
}
