import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Clock3, MonitorSmartphone } from "lucide-react-native";
import { Button, IconTile, Text } from "@/components/ui";

/**
 * Premium lease ending soon (< 3 days, CONTRACT §6). Connecting renews it
 * silently; the button just triggers a sync now.
 */
export function LeaseCountdownBanner({ daysLeft, onRenew }: { daysLeft: number; onRenew: () => void }) {
  const { t } = useTranslation();
  const message = daysLeft <= 0 ? t("homeOffline.leaseEndsToday") : t("homeOffline.leaseEndsIn", { count: daysLeft });
  return (
    <View className="rounded-card border border-accent bg-accent-tint p-4 dark:border-accent-dark dark:bg-accent-tint-dark">
      <View className="flex-row items-start gap-3">
        <IconTile icon={Clock3} tone="accent" size={44} />
        <View className="flex-1">
          <Text variant="bodyStrong">{message}</Text>
          <Text variant="caption" tone="muted" className="mt-0.5">
            {t("homeOffline.leaseRenewHint")}
          </Text>
        </View>
      </View>
      <Button title={t("homeOffline.renewNow")} variant="secondary" size="sm" onPress={onRenew} className="mt-3 self-start" />
    </View>
  );
}

/** 403 DEVICE_REVOKED: the account was opened on more devices than the plan allows. */
export function DeviceRevokedBanner({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="rounded-card border border-danger/40 bg-danger-tint p-4 dark:border-danger-dark/40 dark:bg-danger-tint-dark">
      <View className="flex-row items-start gap-3">
        <IconTile icon={MonitorSmartphone} tone="danger" size={44} />
        <View className="flex-1">
          <Text variant="bodyStrong">{t("homeOffline.revokedTitle")}</Text>
          <Text variant="caption" tone="muted" className="mt-0.5">
            {t("homeOffline.revokedMessage")}
          </Text>
        </View>
      </View>
      <Button title={t("homeOffline.revokedCta")} size="sm" onPress={onSignIn} className="mt-3 self-start" />
    </View>
  );
}
