import { View, useWindowDimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Search, Signpost } from "lucide-react-native";
import { EmptyState, ErrorState, Header, IconButton, Screen, Skeleton, Text } from "@/components/ui";
import { SignTile, gridTileWidth } from "@/components/signs/SignTile";
import { contentRepo, useEntitlement, useLocalQuery } from "@/offline";
import type { AppNavigation } from "@/navigation/types";

/** Traffic-sign categories; a category whose signs are all Premium shows a lock. */
export function SignCategoriesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { width } = useWindowDimensions();
  const ent = useEntitlement();
  const columns = width >= 600 ? 3 : 2;
  const tileWidth = gridTileWidth(width, columns);
  const { data, loading, error, refetch } = useLocalQuery(() => contentRepo.listSignCategories(), [], ["content"]);
  const categories = (data ?? []).filter((c) => c.signCount > 0);

  return (
    <Screen
      scroll
      header={
        <Header
          title={t("signsOffline.title")}
          onBack={navigation.goBack}
          right={
            <IconButton
              icon={Search}
              accessibilityLabel={t("learnOffline.search")}
              onPress={() => navigation.navigate("ContentSearch", undefined)}
            />
          }
        />
      }
      contentClassName="gap-4 pt-2 pb-10"
    >
      <Text variant="callout" tone="muted">
        {t("signsOffline.subtitle")}
      </Text>
      {error && !data ? (
        <ErrorState title={t("common.errorTitle")} message={t("signsOffline.loadError")} onRetry={refetch} />
      ) : loading && !data ? (
        <View className="flex-row flex-wrap gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} width={tileWidth} height={tileWidth + 40} radius={16} />
          ))}
        </View>
      ) : categories.length === 0 ? (
        <EmptyState icon={Signpost} title={t("signsOffline.emptyTitle")} message={t("signsOffline.empty")} />
      ) : (
        <View className="flex-row flex-wrap gap-3">
          {categories.map((c) => (
            <SignTile
              key={c.id}
              width={tileWidth}
              mediaKey={c.mediaKey}
              title={c.name}
              subtitle={t("signsOffline.signCount", { count: c.signCount })}
              locked={!ent.premium && c.freeSignCount === 0}
              onPress={() => navigation.navigate("SignList", { categoryId: c.id })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
