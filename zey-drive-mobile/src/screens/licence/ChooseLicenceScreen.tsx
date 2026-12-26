import { useCallback, useEffect, useRef } from "react";
import { View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { LicenceGrid } from "@/components/licence";
import { Header, Screen, SkeletonList, Text } from "@/components/ui";
import type { LicenceTabName } from "@/navigation/tabGates";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import { useActiveLicenceCategory, type LicenceCategoryRow } from "@/offline";
import { haptics } from "@/utils/haptics";

const TAB_TITLE: Record<LicenceTabName, string> = {
  Learn: "tabs.learn",
  Practice: "tabs.practice",
  Mock: "tabs.mock",
};

/**
 * Grid of licence categories, shown each time the learner opens the book, practice or mock tests
 * (`next`), with the current choice highlighted. Without `next` (the Home card) it only changes the choice.
 */
export function ChooseLicenceScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const next = useRoute<RouteProp<RootStackParamList, "ChooseLicence">>().params?.next;
  const { category, categories, select, loading } = useActiveLicenceCategory();
  const leaving = useRef(false);

  const leave = useCallback(() => {
    if (next) navigation.popTo("Tabs", { screen: next });
    else navigation.goBack();
  }, [navigation, next]);

  const onSelect = useCallback(
    async (cat: LicenceCategoryRow) => {
      if (leaving.current) return; // a second tap while the first is being saved
      leaving.current = true;
      haptics.selection();
      await select(cat).catch(() => {});
      leave();
    },
    [leave, select],
  );

  // Nothing to choose from (content not ready): never keep the learner out of the next screen.
  const empty = !loading && categories.length === 0;
  useEffect(() => {
    if (!empty || leaving.current) return;
    leaving.current = true;
    leave();
  }, [empty, leave]);

  return (
    <Screen
      scroll
      header={<Header title={next ? t(TAB_TITLE[next]) : t("home.licenceCategory")} onBack={() => navigation.goBack()} />}
      contentClassName="pt-1"
    >
      <Text variant="h2" accessibilityRole="header">
        {t("home.licenceCategorySheetTitle")}
      </Text>
      <Text variant="callout" tone="muted" className="mt-1">
        {t("home.licenceCategorySheetSubtitle")}
      </Text>
      <View className="mt-4">
        {categories.length ? (
          <LicenceGrid categories={categories} selectedId={category?.id ?? null} onSelect={onSelect} />
        ) : (
          <SkeletonList rows={6} rowHeight={84} />
        )}
      </View>
    </Screen>
  );
}
