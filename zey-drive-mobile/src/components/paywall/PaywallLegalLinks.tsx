import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/ui";

export interface PaywallLegalLinksProps {
  onTerms: () => void;
  onPrivacy: () => void;
}

/** Terms · Privacy links under the plans. */
export function PaywallLegalLinks({ onTerms, onPrivacy }: PaywallLegalLinksProps) {
  const { t } = useTranslation();
  return (
    <View className="mt-6 flex-row flex-wrap items-center justify-center">
      <Text
        variant="caption"
        tone="muted"
        className="px-2 py-3 underline"
        accessibilityRole="link"
        onPress={onTerms}
        suppressHighlighting
      >
        {t("info.termsAndConditions")}
      </Text>
      <Text variant="caption" tone="subtle">
        ·
      </Text>
      <Text
        variant="caption"
        tone="muted"
        className="px-2 py-3 underline"
        accessibilityRole="link"
        onPress={onPrivacy}
        suppressHighlighting
      >
        {t("info.privacyPolicy")}
      </Text>
    </View>
  );
}
