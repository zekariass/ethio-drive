import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Clock, TriangleAlert, X } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { fetchPaymentHistory } from "@/api/billing";
import { formatPrice } from "@/components/paywall/paywallUtils";
import { fetchLease, runSync } from "@/offline";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { appStorage } from "@/utils/appStorage";
import { pickPaymentBanner, type PaymentBanner } from "./homeCards";

const DISMISSED_KEY = appStorage.KEYS.DISMISSED_PAYMENT_BANNERS;

/**
 * The learner's latest pay-and-verify payment, for the Home banner (design option C):
 * "being checked" while an admin reviews it, "could not confirm" after a rejection (dismissible).
 * Reads `GET /v1/billing/payments` on focus. When the server already approved it but this phone
 * is not premium yet, it refreshes the licence instead of showing anything.
 */
export function usePaymentBanner({ enabled, premium }: { enabled: boolean; premium: boolean }) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    appStorage
      .getItem(DISMISSED_KEY)
      .then((v) => {
        const list: unknown = v ? JSON.parse(v) : [];
        if (Array.isArray(list)) setDismissed(list.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => {});
  }, []);

  const { data, refetch } = useQuery({
    queryKey: ["payments", "history", "home"],
    queryFn: () => fetchPaymentHistory(),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  useFocusEffect(
    useCallback(() => {
      if (enabled) refetch().catch(() => {});
    }, [enabled, refetch]),
  );

  const banner = useMemo<PaymentBanner | null>(
    () => (enabled ? pickPaymentBanner(data, { now: Date.now(), premium, dismissed }) : null),
    [enabled, data, premium, dismissed],
  );

  const approvedRef = banner?.kind === "approved" ? banner.payment.paymentReference : null;
  useEffect(() => {
    if (!approvedRef) return;
    fetchLease()
      .catch(() => {})
      .finally(() => {
        runSync("payment").catch(() => {});
      });
  }, [approvedRef]);

  const dismiss = useCallback(
    (reference: string) => {
      const next = [...dismissed.filter((r) => r !== reference), reference].slice(-20);
      setDismissed(next);
      appStorage.setItem(DISMISSED_KEY, JSON.stringify(next)).catch(() => {});
    },
    [dismissed],
  );

  return { banner: banner?.kind === "approved" ? null : banner, dismiss };
}

export interface PaymentBannerCardProps {
  banner: PaymentBanner;
  onOpen: () => void;
  onDismiss: () => void;
}

export function PaymentBannerCard({ banner, onOpen, onDismiss }: PaymentBannerCardProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const p = banner.payment;
  const failed = banner.kind === "failed";
  const title = failed ? t("home.payment.failedTitle") : t("paywall.review.title");
  const body = failed
    ? t("home.payment.failedBody")
    : [formatPrice(p.amountMinor, p.currency, t), p.paymentMethodDisplayName].filter(Boolean).join(" · ");

  return (
    <View
      className={cn(
        "flex-row items-center rounded-card border",
        failed
          ? "border-danger/30 bg-danger-tint dark:bg-danger-tint-dark"
          : "border-accent/40 bg-accent-tint dark:bg-accent-tint-dark",
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${body}`}
        onPress={onOpen}
        className="min-h-[56px] flex-1 flex-row items-center gap-3 py-3 ps-4 pe-2"
      >
        {failed ? (
          <TriangleAlert size={24} color={colors.danger} strokeWidth={2} />
        ) : (
          <Clock size={24} color={colors.accentText} strokeWidth={2} />
        )}
        <View className="flex-1">
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" tone="muted">
            {body}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </Pressable>
      {failed ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("home.payment.dismiss")}
          onPress={onDismiss}
          hitSlop={8}
          className="h-12 w-12 items-center justify-center"
        >
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}
