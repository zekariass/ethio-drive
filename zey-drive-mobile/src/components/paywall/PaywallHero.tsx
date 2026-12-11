import { memo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, ListChecks, ReceiptText, Timer, WifiOff, type LucideIcon } from "lucide-react-native";
import { IconTile, Text } from "@/components/ui";

export interface PaywallHeroProps {
  /** Verify-a-bank-transfer mode: no sales pitch, just what to do. */
  verifyOnly?: boolean;
}

const BENEFITS: { icon: LucideIcon; key: string }[] = [
  { icon: BookOpen, key: "paywall.benefits.chapters" },
  { icon: ListChecks, key: "paywall.benefits.questions" },
  { icon: Timer, key: "paywall.benefits.mockTests" },
  { icon: WifiOff, key: "paywall.benefits.offline" },
];

/** Value proposition with four benefit rows (or the verify-payment intro). */
export const PaywallHero = memo(function PaywallHero({ verifyOnly = false }: PaywallHeroProps) {
  const { t } = useTranslation();

  if (verifyOnly) {
    return (
      <View className="items-center pb-2 pt-4">
        <IconTile icon={ReceiptText} size={56} />
        <Text variant="h2" align="center" className="mt-4">
          {t("subscriptions.verifyPaymentTitle")}
        </Text>
        <Text variant="callout" tone="muted" align="center" className="mt-1">
          {t("subscriptions.verifyPaymentSubtitle")}
        </Text>
      </View>
    );
  }

  return (
    <View className="pb-2 pt-4">
      <Text variant="h1">{t("paywall.hero.title")}</Text>
      <Text variant="body" tone="muted" className="mt-1">
        {t("paywall.hero.subtitle")}
      </Text>
      <View className="mt-5 gap-3">
        {BENEFITS.map(({ icon, key }) => (
          <View key={key} className="flex-row items-center gap-3">
            <IconTile icon={icon} size={40} />
            <Text variant="bodyStrong" className="flex-1">
              {t(key)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
});
