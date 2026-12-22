import { useCallback } from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ListChecks } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, SectionHeader, Skeleton, SkeletonList } from "@/components/ui";
import {
  ContinuePracticeCard,
  FreeTierBanner,
  ModeCards,
  OverallProgressCard,
  TopicCard,
  loadPracticeOverview,
  usePracticeStarter,
} from "@/components/practice";
import {
  isTopicLocked,
  useActiveLicenceCategory,
  useEntitlement,
  useLocalQuery,
  userRepo,
  type PracticeSession,
  type TopicRow,
} from "@/offline";
import type { AppNavigation } from "@/navigation/types";

/** Practice tab: overall progress, continue card, quick modes and level-1 topics (all local). */
export function PracticeHomeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const ent = useEntitlement();
  const { lcId, category } = useActiveLicenceCategory();
  const { start, busyKey, dialog } = usePracticeStarter();

  const overview = useLocalQuery(() => loadPracticeOverview(lcId), [lcId], ["content", "attempts", "flags", "practice"]);
  const active = useLocalQuery(() => userRepo.getActivePracticeSession(), [], ["practice"]);

  const openPaywall = useCallback(() => navigation.navigate("PaywallScreen"), [navigation]);

  const data = overview.data;
  const level1 = data?.topics.filter((x) => x.parentId == null) ?? [];

  /** A paid level-1 topic with at least one free child (e.g. Traffic signs with free warning signs). */
  const isPartlyFree = useCallback(
    (topic: TopicRow) =>
      isTopicLocked(ent, topic.id) &&
      (data?.topics ?? []).some((c) => c.parentId === topic.id && !isTopicLocked(ent, c.id)),
    [ent, data],
  );

  const onTopic = useCallback(
    (topic: TopicRow) => {
      // A partly free topic opens its sub-topic list, where each child shows its own lock.
      if (isTopicLocked(ent, topic.id) && !isPartlyFree(topic)) return openPaywall();
      if (topic.childCount > 0) return navigation.navigate("PracticeTopics", { parentId: topic.id });
      start({ mode: "topic", topicId: topic.id, title: topic.name });
    },
    [ent, isPartlyFree, navigation, openPaywall, start],
  );

  const modeTitle = (s: PracticeSession) => t(`practiceOffline.modes.${s.mode === "section" ? "topic" : s.mode}`);
  const anyLocked = !ent.premium && level1.some((x) => isTopicLocked(ent, x.id));

  return (
    <Screen
      scroll
      header={
        <Header
          size="large"
          title={t("practiceOffline.home.title")}
          subtitle={category ? t("practiceOffline.home.subtitle", { category: category.name }) : undefined}
        />
      }
      contentClassName="gap-5 pt-2"
    >
      {overview.error && !data ? (
        <ErrorState
          title={t("practiceOffline.errors.loadTitle")}
          message={t("practiceOffline.errors.loadMessage")}
          onRetry={overview.refetch}
        />
      ) : !data ? (
        <View className="gap-4">
          <Skeleton height={124} radius={16} />
          <Skeleton height={112} radius={16} />
          <SkeletonList rows={4} rowHeight={76} />
        </View>
      ) : (
        <>
          <OverallProgressCard totals={data.totals} />

          {active.data && active.data.answeredCount < active.data.questionIds.length ? (
            <ContinuePracticeCard
              session={active.data}
              fallbackTitle={modeTitle(active.data)}
              onContinue={() => navigation.navigate("PracticeSession", { sessionId: active.data!.id })}
            />
          ) : null}

          <View className="gap-3">
            <SectionHeader title={t("practiceOffline.home.modes")} />
            <ModeCards
              mistakes={data.mistakes}
              flagged={data.flagged}
              busyKey={busyKey}
              onStart={(mode) => start({ mode, title: t(`practiceOffline.modes.${mode}`) })}
            />
          </View>

          {anyLocked ? <FreeTierBanner onUnlock={openPaywall} /> : null}

          <View className="gap-3">
            <SectionHeader title={t("practiceOffline.home.topics")} />
            {level1.length === 0 ? (
              <EmptyState
                fill={false}
                icon={ListChecks}
                title={t("practiceOffline.home.noTopicsTitle")}
                message={t("practiceOffline.home.noTopicsMessage")}
              />
            ) : (
              level1.map((topic) => {
                const partlyFree = isPartlyFree(topic);
                return (
                  <TopicCard
                    key={topic.id}
                    topic={topic}
                    progress={data.byTopic.get(topic.id)}
                    locked={isTopicLocked(ent, topic.id) && !partlyFree}
                    partlyFree={partlyFree}
                    busy={busyKey === `topic:${topic.id}`}
                    onPress={() => onTopic(topic)}
                  />
                );
              })
            )}
          </View>
        </>
      )}
      {dialog}
    </Screen>
  );
}
