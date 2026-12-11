import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Signpost } from "lucide-react-native";
import { Card, Icon, IconTile, Text } from "@/components/ui";

/** Prominent entry into the traffic-signs library, shown near the top of Learn. */
export function TrafficSignsEntryCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Card onPress={onPress} padding="lg" accessibilityLabel={t("trafficSigns.categories.title")}>
      <View className="flex-row items-center gap-4">
        <IconTile icon={Signpost} tone="accent" size={52} />
        <View className="flex-1">
          <Text variant="h3">{t("trafficSigns.categories.title")}</Text>
          <Text variant="callout" tone="muted" numberOfLines={2}>
            {t("trafficSigns.categories.subtitle")}
          </Text>
        </View>
        <Icon icon={ChevronRight} size={20} tone="subtle" />
      </View>
    </Card>
  );
}
