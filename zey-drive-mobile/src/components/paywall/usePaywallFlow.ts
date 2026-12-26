import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as WebBrowser from "expo-web-browser";
import { useSubscription, BILLING_ERROR } from "@/hooks/useSubscription";
import { useAuthStore } from "@/store/auth";
import { useJurisdictionStore } from "@/store/jurisdiction";
import {
  BillingApiError,
  checkBackendSubscription,
  getCurrentUserId,
} from "@/services/subscriptionService";
import { createOnlinePayment, fetchAvailablePackages, getPaymentStatus, requestPaymentReview } from "@/api/billing";
import {
  fetchReferralQuote,
  normaliseReferralCode,
  referralRefusalReason,
  type ReferralQuote,
  type ReferralReason,
} from "@/api/referrals";
import { queryClient } from "@/config/queryClient";
import { fetchLease, runSync, useEntitlement } from "@/offline";
import { resetToHome } from "@/navigation/helpers";
import type { RootStackParamList } from "@/navigation/types";
import { haptics } from "@/utils/haptics";
import type { ManualTransferOptions, PaymentMethod } from "@/types/billing";
import {
  ONLINE_CHECKOUT_METHOD,
  buildPayOptions,
  sortMethods,
  classifyPaymentStatus,
  defaultPackage,
  receiptError,
  sortPackages,
  validateVerification,
  visibleParams,
  type PayOption,
  type PaywallPackage,
} from "./paywallUtils";
import { receiptRefusal } from "./receiptReference";

type PaywallNav = NativeStackNavigationProp<RootStackParamList>;

export type FlowState =
  | "loading"
  | "packages"
  /** "Pay and verify" on one screen: amount, account (a tab per method), receipt details. */
  | "manualVerification"
  | "processing"
  | "polling"
  /** Polling hit the hook's 3-minute limit: "we'll confirm when the payment arrives". */
  | "delayed"
  | "reviewRequired"
  | "success"
  | "error";

export interface PaywallErrorView {
  title: string;
  message: string;
  detail: string | null;
}

/** What the learner sent, shown on the "being checked" screen (any field may be unknown). */
export interface ReviewSummary {
  amountMinor: number | null;
  currency: string;
  methodName: string | null;
  /** The account or phone number paid into. */
  account: string | null;
  /** The receipt number the learner typed. */
  transactionNumber: string | null;
  /** ISO time the receipt was submitted. */
  submittedAt: string | null;
}

export interface UsePaywallFlowOptions {
  verifyOnly: boolean;
  /** Came from a locked category: success resets to Home instead of going back. */
  fromCategories: boolean;
  /** ArifPay return reference from `zeydrive://payment/return?ref=…`, or a payment opened from the Home banner. */
  paymentRef?: string;
  /** `paymentRef` is a pay-and-verify payment (a failure is then a verification failure). */
  manualRef?: boolean;
}

/** CONTRACT §8: poll every 3 s for up to 3 min, then "we'll confirm when the payment arrives". */
const POLL_INTERVAL_MS = 3000;
const POLL_MAX_ATTEMPTS = 60;
/** ArifPay successUrl deep-links here; the auth session closes when it is reached. */
const PAYMENT_RETURN_URL = "zeydrive://payment/return";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const httpStatus = (err: unknown) => (err as { response?: { status?: number } } | null)?.response?.status;

const errCode = (err: unknown, fallback: string) => (err instanceof BillingApiError ? err.code : fallback);
const errMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/**
 * The paywall state machine:
 * loading → packages → (online) processing (ArifPay hosted checkout) → polling → success | delayed | error
 *                    → (verify) manualVerification (one screen: amount, account per method tab, receipt form)
 *                               → processing → success | reviewRequired | error
 * plus verifyOnly (straight to "pay and verify"), the guest "save your subscription" prompt and ArifPay deep-link returns.
 * Every poll goes to `GET /v1/billing/payments/{reference}`; success refreshes the offline lease (CONTRACT §8).
 */
export function usePaywallFlow({ verifyOnly, fromCategories, paymentRef, manualRef = false }: UsePaywallFlowOptions) {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<PaywallNav>();
  const isGuest = useAuthStore((s) => s.isGuest);
  // Premium comes from the signed offline lease, not the legacy subscription store.
  const { premium: isPremium } = useEntitlement();
  const jurisdictionId = useJurisdictionStore((s) => s.jurisdiction?.id ?? null);
  const lang = i18n.language;

  const { resolveIdentityForPaywall, fetchChannels, fetchManualOptions, submitManualVerification } =
    useSubscription();

  const [flowState, setFlowState] = useState<FlowState>(paymentRef ? "polling" : "loading");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>(null);
  const [showGuestDialog, setShowGuestDialog] = useState(false);

  const [payOptions, setPayOptions] = useState<PayOption[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<PayOption | null>(null);
  const [packages, setPackages] = useState<PaywallPackage[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<PaywallPackage | null>(null);

  const [manualOptions, setManualOptions] = useState<ManualTransferOptions | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [verificationData, setVerificationData] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // A referral code the server accepted, for one package (another package needs a new quote).
  const [referral, setReferral] = useState<{ packageId: number; quote: ReferralQuote } | null>(null);
  const [referralChecking, setReferralChecking] = useState(false);
  const [referralError, setReferralError] = useState<ReferralReason | "ERROR" | null>(null);

  /** A refused transfer the learner may send for a manual check ("Ask us to check"). */
  const [reviewableRef, setReviewableRef] = useState<string | null>(null);
  const [requestingReview, setRequestingReview] = useState(false);

  /** Payment reference (or numeric id) being polled. */
  const [pollRef, setPollRef] = useState<string | null>(null);
  /** Bumped by "check again" to restart a finished poll. */
  const [pollRun, setPollRun] = useState(0);
  const pollKindRef = useRef<"online" | "manual">("online");

  const pendingActionRef = useRef<PayOption | null>(null);
  const pendingPackageRef = useRef<PaywallPackage | null>(null);
  /** Guests are asked once per visit; after "continue as guest" the flow carries on. */
  const guestAcknowledgedRef = useRef(false);
  const flowStateRef = useRef(flowState);
  flowStateRef.current = flowState;
  const handledRefRef = useRef<string | null>(null);

  const fail = useCallback((code: string, message: string | null, reviewable: string | null = null) => {
    setReviewableRef(reviewable);
    setErrorCode(code);
    setErrorMessage(message);
    setFlowState("error");
    haptics.error();
  }, []);

  const succeed = useCallback(() => {
    setFlowState("success");
    haptics.success();
  }, []);

  /**
   * Payment confirmed: refresh the lease first (CONTRACT §8: premium unlocks offline right
   * away), then push/pull in the background and refresh the legacy subscription caches.
   * A lease failure (offline, device revoked) does not undo the purchase: the background
   * sync and the Home banners pick it up.
   */
  const completePurchase = useCallback(async () => {
    try {
      await fetchLease();
    } catch {
      // handled by the lease state / DeviceRevokedBanner
    }
    runSync("payment").catch(() => {});
    checkBackendSubscription({ force: true }).catch(() => {});
    queryClient
      .invalidateQueries({
        predicate: (q) =>
          q.queryKey.some((k) => typeof k === "string" && /subscription|payment|profile|entitlement/i.test(k)),
      })
      .catch(() => {});
    succeed();
  }, [succeed]);

  // ── Already premium → success ───────────────────────────────────────
  useEffect(() => {
    if (isPremium && !verifyOnly) setFlowState("success");
  }, [isPremium, verifyOnly]);

  // ── Load channels + packages ────────────────────────────────────────
  const loadInitialData = useCallback(async () => {
    if (!jurisdictionId) return;
    setFlowState("loading");
    setErrorCode(null);
    setErrorMessage(null);

    try {
      const result = await resolveIdentityForPaywall();

      if (result.case === "signedOutWithMetadata") {
        Alert.alert(t("subscriptions.signInRequiredTitle"), t("subscriptions.signInRequiredMessage"), [
          { text: t("subscriptions.cancel"), style: "cancel", onPress: () => navigation.goBack() },
          { text: t("subscriptions.signInToContinue"), onPress: () => navigation.navigate("SignInScreen") },
        ]);
        return;
      }
      if (result.case === "noSession") {
        navigation.goBack();
        return;
      }
      if (!result.userId) {
        setErrorCode(BILLING_ERROR.NOT_AUTHENTICATED);
        setFlowState("error");
        return;
      }

      const [availableChannels, availablePackages] = await Promise.all([
        fetchChannels(jurisdictionId),
        fetchAvailablePackages(lang, jurisdictionId),
      ]);
      if (availablePackages.length === 0) {
        throw new BillingApiError(BILLING_ERROR.NO_PACKAGES, "No subscription packages available");
      }
      const options = buildPayOptions(availableChannels);
      const sortedPackages = sortPackages(availablePackages);
      setPayOptions(options);
      setPackages(sortedPackages);
      setSelectedPackage((prev) => sortedPackages.find((p) => p.id === prev?.id) ?? defaultPackage(sortedPackages));
      setSelectedChannel((prev) => (prev && options.includes(prev) ? prev : (options[0] ?? null)));
      setFlowState("packages");
    } catch (err: unknown) {
      fail(errCode(err, BILLING_ERROR.NETWORK_ERROR), errMessage(err, "Failed to load subscription packages"));
    }
  }, [jurisdictionId, lang, resolveIdentityForPaywall, fetchChannels, navigation, t, fail]);

  useEffect(() => {
    if (isPremium && !verifyOnly) return;
    if (!jurisdictionId) return;
    // A deep-link return polls its payment first; plans load when the user goes back to them.
    if (paymentRef) return;
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jurisdictionId, isPremium, verifyOnly]);

  // ── Online purchase (ArifPay hosted checkout) ────────────────────────
  const executeOnlinePurchase = useCallback(
    async (pkg: PaywallPackage) => {
      setSelectedChannel("online");
      setFlowState("processing");
      setErrorCode(null);
      const userId = getCurrentUserId();
      if (!userId) {
        fail(BILLING_ERROR.NOT_AUTHENTICATED, null);
        return;
      }
      try {
        const payment = await createOnlinePayment({
          subscriptionPackageId: pkg.id,
          method: ONLINE_CHECKOUT_METHOD,
          idempotencyKey: `${userId}-${pkg.id}-${Date.now()}`,
        });
        const reference = payment.paymentReference || String(payment.paymentId);
        // The ArifPay return deep link for this payment is handled by this poll.
        handledRefRef.current = reference;
        pollKindRef.current = "online";
        setPollRef(reference);

        if (classifyPaymentStatus(payment.status) === "failed") {
          fail(BILLING_ERROR.PAYMENT_FAILED, payment.message ?? null);
          return;
        }
        if (!payment.checkoutUrl) {
          fail(BILLING_ERROR.CHECKOUT_OPEN_FAILED, null);
          return;
        }
        try {
          // Closes by itself when ArifPay redirects to zeydrive://payment/return?ref=…
          await WebBrowser.openAuthSessionAsync(payment.checkoutUrl, PAYMENT_RETURN_URL);
        } catch {
          fail(BILLING_ERROR.CHECKOUT_OPEN_FAILED, null);
          return;
        }
        // Whatever the browser result (success, cancel, dismiss), the server is the source of truth.
        setFlowState("polling");
      } catch (err) {
        fail(errCode(err, BILLING_ERROR.PAYMENT_FAILED), errMessage(err, "Payment failed"));
      }
    },
    [fail],
  );

  const proceedWithOption = useCallback(
    async (option: PayOption, pkg: PaywallPackage) => {
      setSelectedChannel(option);
      if (option === "online") {
        await executeOnlinePurchase(pkg);
        return;
      }
      if (!jurisdictionId) return;
      setFlowState("loading");
      try {
        const options = await fetchManualOptions(jurisdictionId);
        setManualOptions(options);
        // One screen: the first method (admin order) is open; the others are tabs on the same screen.
        setSelectedMethod(sortMethods(options.paymentMethods ?? [])[0] ?? null);
        setVerificationData({});
        setFieldErrors({});
        setFlowState("manualVerification");
      } catch (err) {
        fail(errCode(err, BILLING_ERROR.NETWORK_ERROR), errMessage(err, "Failed to load manual transfer options"));
      }
    },
    [jurisdictionId, executeOnlinePurchase, fetchManualOptions, fail],
  );

  // ── Selection + primary CTA ─────────────────────────────────────────
  const selectPackage = useCallback((pkg: PaywallPackage) => {
    haptics.selection();
    setSelectedPackage(pkg);
  }, []);

  const selectChannel = useCallback((option: PayOption) => {
    haptics.selection();
    setSelectedChannel(option);
  }, []);

  /** "Pay N ETB" (online) / "Continue" (pay and verify). verifyOnly always goes to "pay and verify". */
  const continueToPayment = useCallback(async () => {
    if (!selectedPackage) return;
    const option: PayOption | null = verifyOnly ? "verify" : selectedChannel;
    if (!option) return;
    setSelectedChannel(option);

    if (isGuest && !guestAcknowledgedRef.current) {
      pendingActionRef.current = option;
      pendingPackageRef.current = selectedPackage;
      setShowGuestDialog(true);
      return;
    }
    await proceedWithOption(option, selectedPackage);
  }, [selectedPackage, selectedChannel, verifyOnly, isGuest, proceedWithOption]);

  // ── Manual transfer ─────────────────────────────────────────────────
  /** Switch the method tab. Each method has its own receipt fields, so typed values are cleared. */
  const selectedMethodId = selectedMethod?.id ?? null;
  const selectMethod = useCallback(
    (method: PaymentMethod) => {
      if (method.id === selectedMethodId) return;
      haptics.selection();
      setSelectedMethod(method);
      setVerificationData({});
      setFieldErrors({});
    },
    [selectedMethodId],
  );

  const setVerificationValue = useCallback((name: string, value: string) => {
    setVerificationData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const activeReferral = referral && selectedPackage && referral.packageId === selectedPackage.id ? referral.quote : null;

  /** Checks a code for the chosen package; the amount to send becomes the server's quote. */
  const applyReferral = useCallback(
    async (raw: string) => {
      const code = normaliseReferralCode(raw);
      if (!selectedPackage || !code) return;
      setReferralChecking(true);
      setReferralError(null);
      try {
        const quote = await fetchReferralQuote(code, selectedPackage.id);
        if (quote.valid) {
          setReferral({ packageId: selectedPackage.id, quote });
          haptics.success();
        } else {
          setReferral(null);
          setReferralError(quote.reason ?? "NOT_FOUND");
          haptics.error();
        }
      } catch {
        setReferralError("ERROR");
      } finally {
        setReferralChecking(false);
      }
    },
    [selectedPackage],
  );

  const removeReferral = useCallback(() => {
    setReferral(null);
    setReferralError(null);
  }, []);

  const executeManualSubmit = useCallback(async () => {
    if (!selectedMethod || !selectedPackage) return;
    const params = visibleParams(selectedMethod, verificationData);
    if (params.length === 0) return;

    // First param is always the primary reference number sent to the API; the rest go in verificationData.
    const primaryValue = (verificationData[params[0].name] ?? "").trim();
    const extraData: Record<string, string> = {};
    for (const param of params.slice(1)) {
      const val = (verificationData[param.name] ?? "").trim();
      if (val) extraData[param.name] = val;
    }

    setFlowState("processing");
    setErrorCode(null);
    const firstAccount = (selectedMethod.receivingAccounts ?? [])[0];

    try {
      const result = await submitManualVerification(
        selectedPackage.id,
        selectedMethod.id,
        primaryValue,
        Object.keys(extraData).length > 0 ? extraData : undefined,
        activeReferral?.code ?? undefined,
      );
      setReviewSummary({
        amountMinor: result.amountMinor ?? null,
        currency: result.currency || selectedPackage.currency,
        methodName: result.paymentMethodDisplayName || selectedMethod.displayName,
        account: firstAccount?.accountNumber ?? firstAccount?.phoneNumber ?? null,
        transactionNumber: primaryValue || null,
        submittedAt: result.submittedAt ?? new Date().toISOString(),
      });

      const reviewable = result.canRequestReview ? result.paymentReference : null;
      if (classifyPaymentStatus(result.status) === "success") {
        await completePurchase();
      } else if (result.status === "review_required") {
        setReviewMessage(result.message);
        setFlowState("reviewRequired");
      } else if (result.status === "failed") {
        fail(BILLING_ERROR.VERIFICATION_FAILED, result.failureReason ?? result.message ?? null, reviewable);
      } else if (result.status === "verification_pending" && result.failureReason?.startsWith("verifier_")) {
        // The verifier is down or out of credit: the payment waits for an admin, like review_required.
        setReviewMessage(result.message);
        setFlowState("reviewRequired");
      } else if (result.status === "expired") {
        fail(BILLING_ERROR.PAYMENT_EXPIRED, result.message ?? null, reviewable);
      } else {
        // initiated / pending / verification_pending → poll
        pollKindRef.current = "manual";
        setPollRef(result.paymentReference || String(result.paymentId));
        setFlowState("polling");
      }
    } catch (err) {
      const receipt = receiptRefusal(err);
      if (receipt) {
        // Nothing was created: back to the form, with the message under the field.
        setFieldErrors(receiptError(receipt, params, t));
        setFlowState("manualVerification");
        haptics.error();
        return;
      }
      const refusal = referralRefusalReason(err);
      if (refusal) {
        // Nothing was created: the code stopped working. Show the full price before they send again.
        setReferral(null);
        setReferralError(refusal);
        setFlowState("manualVerification");
        Alert.alert(t("paywall.referral.refusedTitle"), t("paywall.referral.refusedAtPayment"));
        return;
      }
      fail(errCode(err, BILLING_ERROR.VERIFICATION_FAILED), errMessage(err, "Verification failed"));
    }
  }, [selectedMethod, selectedPackage, verificationData, submitManualVerification, completePurchase, fail, activeReferral, t]);

  const submitManual = useCallback(async () => {
    if (!selectedMethod || !selectedPackage) return;
    const params = visibleParams(selectedMethod, verificationData);
    if (params.length === 0) {
      Alert.alert(t("subscriptions.error"), t("paywall.validation.noParams"));
      return;
    }
    const errors = validateVerification(params, verificationData, t, selectedMethod.verificationRail);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      haptics.error();
      return;
    }
    if (isGuest && !guestAcknowledgedRef.current) {
      pendingActionRef.current = "verify";
      pendingPackageRef.current = selectedPackage;
      setShowGuestDialog(true);
      return;
    }
    await executeManualSubmit();
  }, [selectedMethod, selectedPackage, verificationData, isGuest, t, executeManualSubmit]);

  /** "Ask us to check": an admin looks for the money; the payment then waits like any other review. */
  const requestReview = useCallback(
    async (note: string) => {
      if (!reviewableRef) return;
      setRequestingReview(true);
      try {
        await requestPaymentReview(reviewableRef, note);
        setReviewableRef(null);
        setReviewMessage(null);
        setFlowState("reviewRequired");
        haptics.success();
        queryClient.invalidateQueries({ queryKey: ["payments"] }).catch(() => {});
      } catch (err) {
        haptics.error();
        Alert.alert(
          t("subscriptions.error"),
          t(httpStatus(err) === 429 ? "paywall.askReview.limit" : "paywall.askReview.failed"),
        );
      } finally {
        setRequestingReview(false);
      }
    },
    [reviewableRef, t],
  );

  // ── Poll a payment (GET /v1/billing/payments/{reference}, every 3 s for up to 3 min) ──
  const pollActive = flowState === "polling";
  useEffect(() => {
    if (!pollActive || !pollRef) return;
    let cancelled = false;

    (async () => {
      for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
        if (attempt > 0) await sleep(POLL_INTERVAL_MS);
        if (cancelled) return;
        let status: string;
        let failureReason: string | null = null;
        let reviewable: string | null = null;
        try {
          const detail = await getPaymentStatus(pollRef);
          status = detail.status;
          failureReason = detail.failureReason ?? null;
          reviewable = detail.canRequestReview ? detail.paymentReference : null;
          // Opened from the Home banner: no submission on this screen, so describe it from the server.
          setReviewSummary(
            (prev) =>
              prev ?? {
                amountMinor: detail.amountMinor ?? null,
                currency: detail.currency,
                methodName: detail.paymentMethodDisplayName || null,
                account: null,
                transactionNumber: detail.providerTransactionId ?? null,
                submittedAt: detail.createdAt ?? null,
              },
          );
        } catch (err) {
          if (cancelled) return;
          // Unknown reference: stop polling; the server grants access when the payment lands.
          if (httpStatus(err) === 404) break;
          continue; // transient (offline, 5xx): keep trying until the time limit
        }
        if (cancelled) return;

        const outcome = classifyPaymentStatus(status);
        if (outcome === "pending") continue;
        if (outcome === "success") {
          await completePurchase();
        } else if (outcome === "review") {
          setReviewMessage(null);
          setFlowState("reviewRequired");
        } else if (outcome === "expired") {
          fail(BILLING_ERROR.PAYMENT_EXPIRED, null, reviewable);
        } else {
          fail(
            pollKindRef.current === "manual" ? BILLING_ERROR.VERIFICATION_FAILED : BILLING_ERROR.PAYMENT_FAILED,
            failureReason,
            reviewable,
          );
        }
        return;
      }
      if (!cancelled) setFlowState("delayed");
    })();

    return () => {
      cancelled = true;
    };
  }, [pollActive, pollRef, pollRun, completePurchase, fail]);

  // ── ArifPay return deep link (zeydrive://payment/return?ref=…) ──────
  useEffect(() => {
    if (!paymentRef || handledRefRef.current === paymentRef) return;
    handledRefRef.current = paymentRef;
    // A checkout started on this screen polls by itself once the browser session closes.
    if (flowStateRef.current === "processing") return;
    if (isPremium && !verifyOnly) return;

    pollKindRef.current = manualRef ? "manual" : "online";
    setPollRef(paymentRef);
    setFlowState("polling");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentRef]);

  // ── Guest prompt ────────────────────────────────────────────────────
  const guestContinue = useCallback(async () => {
    setShowGuestDialog(false);
    guestAcknowledgedRef.current = true;
    const action = pendingActionRef.current;
    const pkg = pendingPackageRef.current;
    pendingActionRef.current = null;
    pendingPackageRef.current = null;
    if (!pkg) return;

    setSelectedPackage(pkg);
    if (action === "online") {
      await executeOnlinePurchase(pkg);
    } else if (action === "verify") {
      if (flowStateRef.current === "manualVerification" && selectedMethod) {
        await executeManualSubmit();
      } else {
        await proceedWithOption("verify", pkg);
      }
    }
  }, [executeOnlinePurchase, executeManualSubmit, proceedWithOption, selectedMethod]);

  const guestCreateAccount = useCallback(() => {
    setShowGuestDialog(false);
    pendingActionRef.current = null;
    pendingPackageRef.current = null;
    navigation.navigate("AccountUpgradeScreen");
  }, [navigation]);

  const guestCancel = useCallback(() => {
    setShowGuestDialog(false);
    pendingActionRef.current = null;
    pendingPackageRef.current = null;
  }, []);

  // ── Navigation ──────────────────────────────────────────────────────
  const backToPlans = useCallback(() => {
    if (packages.length > 0) setFlowState("packages");
    else loadInitialData();
  }, [packages.length, loadInitialData]);

  const canStepBack =
    flowState === "manualVerification" ||
    flowState === "reviewRequired" ||
    (flowState === "error" && packages.length > 0);

  const stepBack = useCallback(() => {
    if (flowState === "manualVerification" || flowState === "error" || flowState === "reviewRequired") backToPlans();
    else navigation.goBack();
  }, [flowState, backToPlans, navigation]);

  const close = useCallback(() => navigation.goBack(), [navigation]);

  const finish = useCallback(() => {
    if (fromCategories) resetToHome(navigation);
    else navigation.goBack();
  }, [fromCategories, navigation]);

  const checkAgain = useCallback(() => {
    if (!pollRef) return;
    setPollRun((n) => n + 1);
    setFlowState("polling");
  }, [pollRef]);


  const openHelp = useCallback(() => navigation.navigate("HelpScreen"), [navigation]);
  const openTerms = useCallback(() => navigation.navigate("TermsAndConditions"), [navigation]);
  const openPrivacy = useCallback(() => navigation.navigate("PrivacyPolicy"), [navigation]);

  // ── Friendly error copy ─────────────────────────────────────────────
  const errorView = useMemo<PaywallErrorView>(() => {
    switch (errorCode) {
      case BILLING_ERROR.NETWORK_ERROR:
        return { title: t("common.networkErrorTitle"), message: t("common.networkErrorMessage"), detail: null };
      case BILLING_ERROR.NO_PACKAGES:
      case BILLING_ERROR.NO_CHANNELS:
        return { title: t("paywall.errors.unavailableTitle"), message: t("subscriptions.noOfferings"), detail: null };
      case BILLING_ERROR.NOT_AUTHENTICATED:
        return {
          title: t("subscriptions.signInRequiredTitle"),
          message: t("subscriptions.signInRequiredMessage"),
          detail: null,
        };
      case BILLING_ERROR.PAYMENT_FAILED:
        return { title: t("paywall.errors.paymentTitle"), message: t("subscriptions.paymentFailed"), detail: null };
      case BILLING_ERROR.PAYMENT_EXPIRED:
        return { title: t("paywall.errors.paymentTitle"), message: t("subscriptions.paymentExpired"), detail: null };
      case BILLING_ERROR.CHECKOUT_OPEN_FAILED:
        return { title: t("paywall.errors.paymentTitle"), message: t("paywall.errors.checkoutOpen"), detail: null };
      case BILLING_ERROR.VERIFICATION_FAILED:
        return {
          title: t("subscriptions.verificationFailedTitle"),
          message: t("subscriptions.verificationFailed"),
          // Server reason codes (amount_mismatch, receipt_not_found...) have friendly copy.
          detail:
            errorMessage && /^[a-z_]+$/.test(errorMessage)
              ? t(`subscriptions.verifyReasons.${errorMessage}`, { defaultValue: errorMessage })
              : errorMessage,
        };
      default:
        return { title: t("common.genericErrorTitle"), message: t("subscriptions.error"), detail: errorMessage };
    }
  }, [errorCode, errorMessage, t]);

  return {
    flowState,
    isGuest,
    verifyOnly,
    // data
    payOptions,
    selectedChannel,
    packages,
    selectedPackage,
    manualOptions,
    selectedMethod,
    verificationData,
    fieldErrors,
    referral: activeReferral,
    referralChecking,
    referralError,
    reviewMessage,
    reviewSummary,
    errorView,
    showGuestDialog,
    canCheckAgain: pollRef != null,
    canRequestReview: reviewableRef != null,
    requestingReview,
    // actions
    loadInitialData,
    selectPackage,
    selectChannel,
    continueToPayment,
    selectMethod,
    setVerificationValue,
    applyReferral,
    removeReferral,
    submitManual,
    guestContinue,
    guestCreateAccount,
    guestCancel,
    backToPlans,
    canStepBack,
    stepBack,
    close,
    finish,
    checkAgain,
    requestReview,
    openHelp,
    openTerms,
    openPrivacy,
  };
}
