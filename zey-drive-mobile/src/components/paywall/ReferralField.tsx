import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BadgePercent, X } from "lucide-react-native";
import { Button, Text, TextInput, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import type { ReferralQuote, ReferralReason } from "@/api/referrals";
import { formatPrice } from "./paywallUtils";

export interface ReferralFieldProps {
  /** The code the server accepted for the chosen package, if any. */
  referral: ReferralQuote | null;
  checking: boolean;
  error: ReferralReason | "ERROR" | null;
  currency: string;
  onApply: (code: string) => void;
  onRemove: () => void;
}

/** "Have a referral code?" on the pay-by-transfer screen: the amount to send then comes from the server's quote. */
export function ReferralField({ referral, checking, error, currency, onApply, onRemove }: ReferralFieldProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const message = error === "ERROR" ? t("paywall.referral.error") : error ? t(`paywall.referral.reasons.${error}`) : null;

  if (referral) {
    return (
      <View className="flex-row items-start gap-3 rounded-control border border-success/40 bg-success/10 px-4 py-3">
        <BadgePercent size={20} color={colors.primary} strokeWidth={2.2} />
        <View className="flex-1">
          <Text variant="bodyStrong">
            {t("paywall.referral.applied", {
              name: referral.partnerName ?? referral.code ?? "",
              percent: Number(referral.discountPercent ?? 0),
            })}
          </Text>
          <Text variant="callout" tone="muted">
            {referral.discountMinor > 0
              ? t("paywall.referral.saving", { amount: formatPrice(referral.discountMinor, currency, t) })
              : t("paywall.referral.noExtra")}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("paywall.referral.remove")} hitSlop={8} onPress={onRemove}>
          <X size={20} color={colors.textSecondary} strokeWidth={2.2} />
        </Pressable>
      </View>
    );
  }

  if (!open && !error) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        hitSlop={8}
        className="min-h-[40px] flex-row items-center gap-1.5 self-start"
      >
        <BadgePercent size={18} color={colors.primary} strokeWidth={2.2} />
        <Text variant="label" tone="primary">
          {t("paywall.referral.toggle")}
        </Text>
      </Pressable>
    );
  }

  return (
    <View className="gap-1.5">
      <Text variant="label">{t("paywall.referral.label")}</Text>
      <View className="flex-row items-center gap-2">
        <TextInput
          value={code}
          onChangeText={(text) => setCode(text.toUpperCase())}
          placeholder={t("paywall.referral.placeholder")}
          accessibilityLabel={t("paywall.referral.label")}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={24}
          editable={!checking}
          onSubmitEditing={() => onApply(code)}
          className={cn(
            "min-h-[48px] flex-1 rounded-control border bg-surface px-4 py-3 dark:bg-surface-dark",
            message ? "border-danger dark:border-danger-dark" : "border-line dark:border-line-dark",
          )}
        />
        <Button
          title={t("paywall.referral.apply")}
          variant="secondary"
          loading={checking}
          disabled={checking || !code.replace(/[^A-Za-z0-9]/g, "")}
          onPress={() => onApply(code)}
        />
      </View>
      {message ? (
        <Text variant="caption" tone="danger">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
