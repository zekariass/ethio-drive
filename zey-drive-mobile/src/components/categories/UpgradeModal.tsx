import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Lock, Sparkles } from "lucide-react-native";
import { Button, Sheet, Text } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  /** Opens the paywall. */
  onUpgrade: () => void;
}

/** Bottom sheet shown when a locked topic is tapped; single CTA to the paywall. */
export function UpgradeModal({ visible, onClose, onUpgrade }: UpgradeModalProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      scroll={false}
      footer={<Button title={t("categories.upgradeCta")} icon={Sparkles} onPress={onUpgrade} size="lg" />}
    >
      <View className="items-center pt-4">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-accent-tint dark:bg-accent-tint-dark">
          <Lock size={30} color={colors.accentText} strokeWidth={2.2} />
        </View>
        <Text variant="h2" align="center" className="mt-4">
          {t("categories.upgradeTitle")}
        </Text>
        <Text variant="body" tone="muted" align="center" className="mt-2 px-2">
          {t("categories.upgradeMessage")}
        </Text>
      </View>
    </Sheet>
  );
}
