import { View, useWindowDimensions } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Signpost } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, Skeleton, Text } from "@/components/ui";
import { SignTile, gridTileWidth } from "@/components/signs/SignTile";
import { contentRepo, isSignLocked, useEntitlement, useLocalQuery } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

/** All signs of one category as a picture grid. */
export function SignListScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { categoryId } = useRoute<RouteProp<RootStackParamList, "SignList">>().params;
  const { width } = useWindowDimensions();
  const ent = useEntitlement();
  const columns = width >= 600 ? 4 : width >= 380 ? 3 : 2;
  const tileWidth = gridTileWidth(width, columns);

  const { data, loading, error, refetch } = useLocalQuery(
    async () => {
      const [signs, categories] = await Promise.all([contentRepo.listSigns(categoryId), contentRepo.listSignCategories()]);
      return { signs, category: categories.find((c) => c.id === categoryId) ?? null };
    },
    [categoryId],
    ["content"],
  );
  const signs = data?.signs ?? [];

  return (
    <Screen
      scroll
      header={<Header title={data?.category?.name ?? t("signsOffline.title")} onBack={navigation.goBack} />}
      contentClassName="gap-4 pt-2 pb-10"
    >
      {data?.category?.description ? (
        <Text variant="callout" tone="muted">
          {data.category.description}
        </Text>
      ) : null}
      {error && !data ? (
        <ErrorState title={t("common.errorTitle")} message={t("signsOffline.loadError")} onRetry={refetch} />
      ) : loading && !data ? (
        <View className="flex-row flex-wrap gap-3">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} width={tileWidth} height={tileWidth + 36} radius={16} />
          ))}
        </View>
      ) : signs.length === 0 ? (
        <EmptyState icon={Signpost} title={t("signsOffline.emptyTitle")} message={t("signsOffline.emptyCategory")} />
      ) : (
        <View className="flex-row flex-wrap gap-3">
          {signs.map((s) => {
            const locked = isSignLocked(ent, s);
            return (
              <SignTile
                key={s.id}
                width={tileWidth}
                mediaKey={s.mediaKey}
                title={s.name}
                locked={locked}
                onPress={() => (locked ? navigation.navigate("PaywallScreen") : navigation.navigate("SignDetail", { signId: s.id }))}
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}
