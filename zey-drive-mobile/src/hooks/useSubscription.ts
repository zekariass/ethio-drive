import { useCallback } from "react";
import { Linking } from "react-native";
import { useSubscriptionStore } from "@/store/subscription";
import { useAuthStore } from "@/store/auth";
import {
  resolveAuthCase,
  getCurrentUserId,
  checkBackendSubscription,
  fetchPaymentChannels,
  fetchSubscriptionPackages,
  fetchManualTransferOptions,
  createOnlinePayment,
  submitManualTransferVerification,
  getPaymentById,
  BillingApiError,
} from "@/services/subscriptionService";
import type {
  PaymentChannel,
  SubscriptionPackage,
  ManualTransferOptions,
  CreatePaymentResponse,
  VerificationSubmissionResponse,
  PaymentDetail,
  PaymentStatus,
  EntitlementInfo,
} from "@/types/billing";

// ── Polling constants ─────────────────────────────────────────────────

const POLL_INTERVAL_MS = 3000;
const POLL_MAX_ATTEMPTS = 60; // 3 minutes max

const POLL_STATUSES: PaymentStatus[] = ["initiated", "pending", "verification_pending"];
const TERMINAL_STATUSES: PaymentStatus[] = ["succeeded", "failed", "refunded", "expired", "review_required"];

// ── Error codes ───────────────────────────────────────────────────────

export const BILLING_ERROR = {
  NOT_AUTHENTICATED: "NOT_AUTHENTICATED",
  NO_CHANNELS: "NO_CHANNELS_AVAILABLE",
  NO_PACKAGES: "NO_PACKAGES_AVAILABLE",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  PAYMENT_EXPIRED: "PAYMENT_EXPIRED",
  PAYMENT_REVIEW: "PAYMENT_REVIEW_REQUIRED",
  VERIFICATION_FAILED: "VERIFICATION_FAILED",
  NETWORK_ERROR: "NETWORK_ERROR",
  CHECKOUT_OPEN_FAILED: "CHECKOUT_OPEN_FAILED",
  POLL_TIMEOUT: "POLL_TIMEOUT",
  VALIDATION_ERROR: "VALIDATION_ERROR",
} as const;

export type BillingErrorCode = (typeof BILLING_ERROR)[keyof typeof BILLING_ERROR];

interface UseSubscriptionReturn {
  isPremium: boolean;
  isLoading: boolean;
  error: string | null;

  /** Determine auth case and begin paywall flow. Returns userId if safe to proceed, or null. */
  resolveIdentityForPaywall: () => Promise<{
    case: "registered" | "guest" | "signedOutWithMetadata" | "noSession";
    userId: string | null;
  }>;

  /** Load available payment channels for a jurisdiction */
  fetchChannels: (jurisdictionId: number) => Promise<PaymentChannel[]>;

  /** Load subscription packages for online payment */
  fetchOnlinePackages: (
    jurisdictionId: number,
  ) => Promise<SubscriptionPackage[]>;

  /** Load manual transfer options (methods + packages) */
  fetchManualOptions: (
    jurisdictionId: number,
  ) => Promise<ManualTransferOptions>;

  /** Create online payment, open checkout URL, poll until terminal status */
  startOnlinePayment: (
    subscriptionPackageId: number,
    options?: { successUrl?: string; cancelUrl?: string },
  ) => Promise<{ payment: CreatePaymentResponse; finalStatus: PaymentStatus }>;

  /** Submit manual transfer verification */
  submitManualVerification: (
    subscriptionPackageId: number,
    paymentMethodId: number,
    referenceNumber: string,
    verificationData?: Record<string, string>,
    referralCode?: string,
  ) => Promise<VerificationSubmissionResponse>;

  /** Poll payment status until terminal */
  pollPaymentStatus: (paymentId: number) => Promise<PaymentDetail>;

  /** Refresh subscription state from backend */
  refresh: () => Promise<void>;
}

export function useSubscription(): UseSubscriptionReturn {
  const isPremium = useSubscriptionStore((s) => s.isPremium);
  const isLoading = useSubscriptionStore((s) => s.isLoading);
  const error = useSubscriptionStore((s) => s.error);
  const setLoading = useSubscriptionStore((s) => s.setLoading);
  const setError = useSubscriptionStore((s) => s.setError);
  const setEntitlement = useSubscriptionStore((s) => s.setEntitlement);


  const resolveIdentityForPaywall = useCallback(async () => {
    const authCase = await resolveAuthCase();
    const userId = getCurrentUserId();
    return { case: authCase, userId };
  }, []);

  const fetchChannels = useCallback(
    async (jurisdictionId: number): Promise<PaymentChannel[]> => {
      const channels = (await fetchPaymentChannels(jurisdictionId)) ?? [];
      const available = channels.filter((c) => c.available);
      if (available.length === 0) {
        throw new BillingApiError(
          BILLING_ERROR.NO_CHANNELS,
          "No payment channels available for this jurisdiction",
        );
      }
      return available;
    },
    [],
  );

  const fetchOnlinePackages = useCallback(
    async (jurisdictionId: number): Promise<SubscriptionPackage[]> => {
      const packages = (await fetchSubscriptionPackages(jurisdictionId)) ?? [];
      if (!packages || packages.length === 0) {
        throw new BillingApiError(
          BILLING_ERROR.NO_PACKAGES,
          "No subscription packages available",
        );
      }
      return packages;
    },
    [],
  );

  const fetchManualOptions = useCallback(
    async (jurisdictionId: number): Promise<ManualTransferOptions> => {
      const options = (await fetchManualTransferOptions(jurisdictionId)) ?? {
        paymentMethods: [],
        subscriptionPackages: [],
      };
      if (
        (!options.paymentMethods || options.paymentMethods.length === 0) ||
        (!options.subscriptionPackages || options.subscriptionPackages.length === 0)
      ) {
        throw new BillingApiError(
          BILLING_ERROR.NO_CHANNELS,
          "No manual transfer methods or packages available",
        );
      }
      return options;
    },
    [],
  );

  const pollPaymentStatus = useCallback(
    async (paymentId: number): Promise<PaymentDetail> => {
      let attempts = 0;

      while (attempts < POLL_MAX_ATTEMPTS) {
        const payment = await getPaymentById(paymentId);

        if (TERMINAL_STATUSES.includes(payment.status)) {
          // Update store if succeeded
          if (payment.status === "succeeded" && payment.entitlementId) {
            const entitlement: EntitlementInfo = {
              entitlementId: payment.entitlementId,
              entitlementStatus: payment.entitlementStatus ?? "active",
              entitlementStartsAt: payment.entitlementStartsAt,
              entitlementExpiresAt: payment.entitlementExpiresAt,
            };
            setEntitlement(entitlement);

            // Also refresh backend subscription (expiry etc.)
            try {
              await checkBackendSubscription({ force: true });
            } catch {
              // Non-blocking
            }
          }
          return payment;
        }

        attempts++;
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }

      throw new BillingApiError(
        BILLING_ERROR.POLL_TIMEOUT,
        "Payment status polling timed out",
      );
    },
    [setEntitlement],
  );

  const startOnlinePayment = useCallback(
    async (
      subscriptionPackageId: number,
      options?: { successUrl?: string; cancelUrl?: string },
    ): Promise<{ payment: CreatePaymentResponse; finalStatus: PaymentStatus }> => {
      const userId = getCurrentUserId();
      if (!userId) {
        setError(BILLING_ERROR.NOT_AUTHENTICATED);
        throw new BillingApiError(
          BILLING_ERROR.NOT_AUTHENTICATED,
          "User not authenticated",
        );
      }

      setLoading(true);
      setError(null);

      try {
        // 1. Create payment
        const payment = await createOnlinePayment({
          subscriptionPackageId,
          successUrl: options?.successUrl,
          cancelUrl: options?.cancelUrl,
          idempotencyKey: `${userId}-${subscriptionPackageId}-${Date.now()}`,
        });

        // 2. Open checkout URL
        if (payment.checkoutUrl) {
          try {
            await Linking.openURL(payment.checkoutUrl);
          } catch {
            throw new BillingApiError(
              BILLING_ERROR.CHECKOUT_OPEN_FAILED,
              "Failed to open checkout URL",
            );
          }
        }

        // 3. Poll for status
        const finalPayment = await pollPaymentStatus(payment.paymentId);

        return { payment, finalStatus: finalPayment.status };
      } catch (err) {
        if (err instanceof BillingApiError) {
          setError(err.code);
        } else {
          setError(BILLING_ERROR.PAYMENT_FAILED);
        }
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [setLoading, setError, pollPaymentStatus],
  );

  const submitManualVerification = useCallback(
    async (
      subscriptionPackageId: number,
      paymentMethodId: number,
      referenceNumber: string,
      verificationData?: Record<string, string>,
      referralCode?: string,
    ): Promise<VerificationSubmissionResponse> => {
      const userId = getCurrentUserId();
      if (!userId) {
        setError(BILLING_ERROR.NOT_AUTHENTICATED);
        throw new BillingApiError(
          BILLING_ERROR.NOT_AUTHENTICATED,
          "User not authenticated",
        );
      }

      setLoading(true);
      setError(null);

      try {
        const result = await submitManualTransferVerification({
          subscriptionPackageId,
          paymentMethodId,
          referenceNumber,
          verificationData,
          ...(referralCode ? { referralCode } : {}),
        });

        // If succeeded immediately (automatic verification), update store
        if (result.status === "succeeded") {
          // Refresh backend subscription to get full entitlement info
          try {
            await checkBackendSubscription({ force: true });
          } catch {
            // Non-blocking
          }
        }

        return result;
      } catch (err) {
        if (err instanceof BillingApiError) {
          setError(err.code);
        } else {
          setError(BILLING_ERROR.VERIFICATION_FAILED);
        }
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [setLoading, setError],
  );

  const refresh = useCallback(async (): Promise<void> => {
    const userId = getCurrentUserId();
    if (!userId) return;

    try {
      await checkBackendSubscription({ force: true });

    } catch {
      // Silent failure on refresh
    }
  }, []);

  return {
    isPremium,
    isLoading,
    error,
    resolveIdentityForPaywall,
    fetchChannels,
    fetchOnlinePackages,
    fetchManualOptions,
    startOnlinePayment,
    submitManualVerification,
    pollPaymentStatus,
    refresh,
  };
}
