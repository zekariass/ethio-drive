import { useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CalendarClock, Crown, RefreshCw, Sparkles, TriangleAlert, WifiOff } from "lucide-react-native";
import { Button, Card, IconTile, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { useSubscriptionStore } from "@/store/subscription";
import { useEntitlement, useOfflineStore } from "@/offline";

interface SubscriptionCardProps {
  onViewPricing: () => void;
  /** Re-checks the subscription with the server. */
  onRefresh: () => void;
  isRefreshing: boolean;
}

function formatDate(dateStr: string | number | undefined | null, locale: string): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  try {
    return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function isPast(dateStr: string | undefined | null): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) && d.getTime() < Date.now();
}

/**
 * Plan status: premium with expiry, expired, or free with an upgrade CTA.
 * Premium and "works offline until …" come from the signed offline lease (CONTRACT §6);
 * the server subscription only adds the renew/expiry wording when it is known.
 */
export function SubscriptionCard({ onViewPricing, onRefresh, isRefreshing }: SubscriptionCardProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useResolvedTheme();
  const { premium: isPremium, leaseUntil } = useEntitlement();
  const leaseEnt = useOfflineStore((s) => (s.lease.status === "ok" ? (s.lease.claims?.ent ?? null) : null));
  const sub = useSubscriptionStore((s) => s.backendSubscription);

  const details = useMemo(() => {
    // Latest entitlement expiry from the lease, else the server subscription.
    const lifetime = !!leaseEnt?.some((e) => String(e.pkg).toUpperCase() === "LIFETIME");
    const leaseEnd = leaseEnt
      ?.map((e) => e.exp)
      .filter(Boolean)
      .sort()
      .pop();
    const end = leaseEnd ?? sub?.expiresAt ?? sub?.currentPeriodEnd ?? null;
    if (!end && !lifetime) return sub ? { expired: false, lifetime: false, label: "", date: null } : null;
    const expired = !lifetime && isPast(end);
    return {
      expired,
      lifetime,
      label: expired
        ? t("profile.subscription.expired")
        : sub?.autoRenew
          ? t("profile.subscription.renewsOn")
          : t("profile.subscription.accessEndsOn"),
      date: lifetime ? null : formatDate(end, i18n.language),
    };
  }, [leaseEnt, sub, t, i18n.language]);

  const offlineUntil = isPremium ? formatDate(leaseUntil, i18n.language) : null;

  if (isPremium) {
    return (
      <Card>
        <View className="flex-row items-center gap-3">
          <IconTile icon={Crown} tone="accent" />
          <View className="flex-1">
            <Text variant="caption" tone="muted">
              {t("profile.subscription.currentPlan")}
            </Text>
            <Text variant="h3">
              {t("profile.subscription.planPremium")}
              {details?.lifetime ? ` · ${t("paywall.period.lifetime")}` : ""}
            </Text>
          </View>
        </View>
        {details?.date ? (
          <View className="mt-3 flex-row items-center gap-2">
            <CalendarClock size={16} color={colors.textSecondary} />
            <Text variant="callout" tone="muted">
              {details.label}: {details.date}
            </Text>
          </View>
        ) : null}
        {offlineUntil ? (
          <View className="mt-2 flex-row items-center gap-2">
            <WifiOff size={16} color={colors.textSecondary} />
            <Text variant="callout" tone="muted">
              {t("paywallOffline.worksOfflineUntil", { date: offlineUntil })}
            </Text>
          </View>
        ) : null}
        <Button
          className="mt-4"
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          title={t("profile.subscription.refresh")}
          loading={isRefreshing}
          onPress={onRefresh}
        />
      </Card>
    );
  }

  const expired = details?.expired === true;
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <IconTile icon={expired ? TriangleAlert : Sparkles} tone={expired ? "danger" : "primary"} />
        <View className="flex-1">
          <Text variant="h3">{expired ? t("profile.subscription.expired") + (details?.date ? ` ${details.date}` : "") : t("profile.subscription.noSubscription")}</Text>
          <Text variant="callout" tone="muted">
            {expired ? t("profile.subscription.expiredMessage") : t("profile.subscription.subscribeMessage")}
          </Text>
        </View>
      </View>
      <View className="mt-4 flex-row gap-2">
        <View className="flex-1">
          <Button
            size="sm"
            icon={Sparkles}
            title={expired ? t("profile.subscription.subscribeAgain") : t("profile.subscription.viewPricing")}
            onPress={onViewPricing}
          />
        </View>
        <Button
          size="sm"
          variant="secondary"
          fullWidth={false}
          icon={RefreshCw}
          title={t("profile.subscription.refresh")}
          loading={isRefreshing}
          onPress={onRefresh}
        />
      </View>
    </Card>
  );
}
