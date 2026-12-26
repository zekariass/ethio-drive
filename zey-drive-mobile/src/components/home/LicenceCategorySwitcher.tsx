import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Layers } from "lucide-react-native";
import { licenceColor, licenceIcon } from "@/components/licence";
import { Card, Skeleton, Text } from "@/components/ui";
import type { AppNavigation } from "@/navigation/types";
import { useActiveLicenceCategory } from "@/offline";

/**
 * Full-width card with the selected licence category in large text; opens the licence grid to change it.
 * Everything the learner sees depends on this choice, so it stands out in the colour of its tile.
 * Categories come from the offline content pack (no network); the default
 * category is selected on first launch by useActiveLicenceCategory.
 */
export function LicenceCategorySwitcher() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { category: current, categories, loading } = useActiveLicenceCategory();

  if (loading && !current) return <Skeleton height={72} radius={16} />;
  if (!categories.length) return null;
  const CurrentIcon = current ? licenceIcon(current.code) : Layers;

  return (
    <Card
      variant="primary"
      // Same solid colour as the grid tile, in both themes.
      style={{ backgroundColor: licenceColor(current?.code ?? "ALL") }}
      onPress={() => navigation.navigate("ChooseLicence")}
      accessibilityLabel={current ? `${t("home.licenceCategory")}: ${current.name}` : t("home.licenceCategory")}
    >
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-control bg-white/15">
          <CurrentIcon size={28} color="#FFFFFF" strokeWidth={2.2} />
        </View>
        <View className="flex-1">
          <Text variant="caption" className="text-white/80">
            {t("home.licenceCategory")}
          </Text>
          <Text variant="h2" className="text-white" numberOfLines={2}>
            {current ? current.name : "–"}
          </Text>
        </View>
        <ChevronRight size={26} color="#FFFFFF" strokeWidth={2.4} />
      </View>
    </Card>
  );
}
