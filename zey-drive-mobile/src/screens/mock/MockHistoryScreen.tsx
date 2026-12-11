import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import { ClipboardList, Percent, Trophy } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, Skeleton, StatTile } from "@/components/ui";
import { MockHistoryCard } from "@/components/mock/MockHistoryCard";
import { ratio } from "@/components/mock/mockUtils";
import { useLocalQuery, userRepo } from "@/offline";
import type { AppNavigation } from "@/navigation/types";

/** Finished mock tests, newest first (incl. ones synced from other devices). */
export function MockHistoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();

  const { data, loading, error, refetch } = useLocalQuery(
    async () => (await userRepo.listMockSessions(200)).filter((s) => s.status === "completed"),
    [],
    ["mock"],
  );

  const header = <Header title={t("mockOffline.history.title")} onBack={() => navigation.goBack()} />;

  if (error) {
    return (
      <Screen header={header}>
        <ErrorState onRetry={refetch} />
      </Screen>
    );
  }

  const sessions = data ?? [];
  const passedCount = sessions.filter((s) => s.passed).length;
  const best = sessions.reduce((m, s) => Math.max(m, ratio(s.score ?? 0, s.total ?? s.questionIds.length)), 0);

  return (
    <Screen scroll header={header} contentClassName="gap-4" refreshing={loading && !!data} onRefresh={refetch}>
      {loading && !data ? (
        <View className="gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={84} />
          ))}
        </View>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t("mockOffline.history.emptyTitle")}
          message={t("mockOffline.history.empty")}
          actionLabel={t("mockOffline.start.start")}
          onAction={() => navigation.navigate("Tabs", { screen: "Mock" })}
        />
      ) : (
        <>
          <View className="flex-row gap-3">
            <StatTile className="flex-1" icon={ClipboardList} label={t("mockOffline.history.taken")} value={String(sessions.length)} />
            <StatTile className="flex-1" icon={Trophy} tone="success" label={t("mockOffline.history.passedCount")} value={String(passedCount)} />
            <StatTile className="flex-1" icon={Percent} tone="accent" label={t("mockOffline.history.best")} value={`${Math.round(best * 100)}%`} />
          </View>
          <View className="gap-3">
            {sessions.map((s) => (
              <MockHistoryCard
                key={s.id}
                session={s}
                onPress={() => navigation.navigate("MockResults", { sessionId: s.id })}
              />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
