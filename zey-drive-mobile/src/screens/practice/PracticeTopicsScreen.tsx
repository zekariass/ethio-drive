import { useCallback } from "react";
import { View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ListChecks } from "lucide-react-native";
import { EmptyState, ErrorState, Header, Screen, SkeletonList, Text } from "@/components/ui";
import { FreeTierBanner, TopicCard, loadPracticeOverview, usePracticeStarter } from "@/components/practice";
import { isTopicLocked, useActiveLicenceCategory, useEntitlement, useLocalQuery, type TopicRow } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

/** Level-2 topics of one level-1 topic, plus "all of <parent>". */
export function PracticeTopicsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, "PracticeTopics">>();
  const ent = useEntitlement();
  const { lcId } = useActiveLicenceCategory();
  const { start, busyKey, dialog } = usePracticeStarter();

  const overview = useLocalQuery(() => loadPracticeOverview(lcId), [lcId], ["content", "attempts", "flags", "practice"]);
  const data = overview.data;
  const parent = data?.topics.find((x) => x.id === params.parentId) ?? null;
  const children = data?.topics.filter((x) => x.parentId === params.parentId) ?? [];

  const openPaywall = useCallback(() => navigation.navigate("PaywallScreen"), [navigation]);
  const onTopic = useCallback(
    (topic: TopicRow, title?: string) => {
      if (isTopicLocked(ent, topic.id)) return openPaywall();
      start({ mode: "topic", topicId: topic.id, title: title ?? topic.name });
    },
    [ent, openPaywall, start],
  );

  const parentLocked = parent ? isTopicLocked(ent, parent.id) : false;

  return (
    <Screen
      scroll
      header={<Header title={parent?.name ?? t("practiceOffline.home.title")} onBack={() => navigation.goBack()} />}
      contentClassName="gap-3 pt-2"
    >
      {overview.error && !data ? (
        <ErrorState
          title={t("practiceOffline.errors.loadTitle")}
          message={t("practiceOffline.errors.loadMessage")}
          onRetry={overview.refetch}
        />
      ) : !data ? (
        <SkeletonList rows={5} rowHeight={76} />
      ) : !parent ? (
        <EmptyState icon={ListChecks} title={t("practiceOffline.home.noTopicsTitle")} message={t("practiceOffline.home.noTopicsMessage")} />
      ) : (
        <>
          {parent.description ? (
            <Text variant="callout" tone="muted" className="mb-1">
              {parent.description}
            </Text>
          ) : null}

          {parentLocked ? <FreeTierBanner onUnlock={openPaywall} /> : null}

          <TopicCard
            topic={{ ...parent, childCount: 0 }}
            title={t("practiceOffline.topic.allOf", { name: parent.name })}
            progress={data.byTopic.get(parent.id)}
            locked={parentLocked}
            busy={busyKey === `topic:${parent.id}`}
            onPress={() => onTopic(parent, parent.name)}
          />

          <View className="mt-2 gap-3">
            {children.map((topic) => (
              <TopicCard
                key={topic.id}
                topic={topic}
                progress={data.byTopic.get(topic.id)}
                locked={isTopicLocked(ent, topic.id)}
                busy={busyKey === `topic:${topic.id}`}
                onPress={() => onTopic(topic)}
              />
            ))}
          </View>
        </>
      )}
      {dialog}
    </Screen>
  );
}
