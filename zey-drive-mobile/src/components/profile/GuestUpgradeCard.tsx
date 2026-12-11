import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CloudUpload } from "lucide-react-native";
import { Button, Card, IconTile, Text } from "@/components/ui";

/** Prompts guests to create an account so progress and purchases are kept. */
export function GuestUpgradeCard({ onUpgrade }: { onUpgrade: () => void }) {
  const { t } = useTranslation();
  return (
    <Card variant="tonal">
      <View className="flex-row items-center gap-3">
        <IconTile icon={CloudUpload} />
        <View className="flex-1">
          <Text variant="bodyStrong">{t("auth.upgrade.cardTitle")}</Text>
          <Text variant="callout" tone="muted">
            {t("auth.upgrade.cardSubtitle")}
          </Text>
        </View>
      </View>
      <Button className="mt-4" size="sm" title={t("auth.upgrade.upgradeButton")} onPress={onUpgrade} />
    </Card>
  );
}
