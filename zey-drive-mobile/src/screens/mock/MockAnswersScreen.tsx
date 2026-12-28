import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { BookOpen, ChevronLeft, ChevronRight, Lightbulb, PartyPopper } from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  IconButton,
  LoadingState,
  OptionCard,
  Screen,
  SegmentedControl,
  Text,
  type OptionState,
} from "@/components/ui";
import { ReportQuestionLink } from "@/components/report/ReportQuestionLink";
import { QuestionImage } from "@/components/media/QuestionImage";
import { MarkdownView } from "@/components/markdown/MarkdownView";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { contentRepo, resolveMedia, useLocalQuery, userRepo, type QuestionRow } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

type Route = RouteProp<RootStackParamList, "MockAnswers">;
type Filter = "all" | "wrong";

/** Answer-by-answer review of a finished mock test (correct / your answer / explanation). */
export function MockAnswersScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { sessionId, index: startIndex } = useRoute<Route>().params;
  const { colors } = useResolvedTheme();
  const scrollRef = useRef<ScrollView>(null);

  const { data, loading, error, refetch } = useLocalQuery(
    async () => {
      const session = await userRepo.getMockSession(sessionId);
      if (!session) return null;
      const rows = await contentRepo.getQuestions(session.questionIds);
      const byId = new Map(rows.map((q) => [q.id, q]));
      const questions = session.questionIds.map((id) => byId.get(id)).filter((q): q is QuestionRow => !!q);
      return { session, questions };
    },
    [sessionId],
    ["mock"],
  );

  const [filter, setFilter] = useState<Filter>("all");
  const [pos, setPos] = useState(startIndex ?? 0);

  const isCorrect = (q: QuestionRow) => {
    const chosen = data?.session.answers[String(q.id)];
    return chosen != null && q.options.some((o) => o.id === chosen && o.isCorrect);
  };

  const visible = useMemo(
    () => (data ? (filter === "all" ? data.questions : data.questions.filter((q) => !isCorrect(q))) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, filter],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [pos, filter]);

  const header = <Header title={t("mockOffline.answers.title")} onBack={() => navigation.goBack()} />;

  if (error) {
    return (
      <Screen header={header}>
        <ErrorState onRetry={refetch} />
      </Screen>
    );
  }
  if (loading && !data) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!data || data.questions.length === 0) {
    return (
      <Screen header={header}>
        <EmptyState title={t("mockOffline.answers.unavailableTitle")} message={t("mockOffline.answers.unavailable")} />
      </Screen>
    );
  }

  const { session } = data;
  const wrongCount = data.questions.filter((q) => !isCorrect(q)).length;
  const safePos = Math.min(pos, Math.max(0, visible.length - 1));
  const q = visible[safePos];

  const filterBar = (
    <View className="gap-3 px-screen pb-3">
      <SegmentedControl<Filter>
        options={[
          { value: "all", label: t("mockOffline.answers.filterAll", { count: data.questions.length }) },
          { value: "wrong", label: t("mockOffline.answers.filterWrong", { count: wrongCount }) },
        ]}
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPos(0);
        }}
      />
    </View>
  );

  if (!q) {
    return (
      <Screen header={<View>{header}{filterBar}</View>}>
        <EmptyState icon={PartyPopper} title={t("mockOffline.answers.noWrongTitle")} message={t("mockOffline.answers.noWrong")} />
      </Screen>
    );
  }

  const qKey = String(q.id);
  const chosen = session.answers[qKey];
  const order = session.optionOrder[qKey] ?? q.options.map((o) => o.id);
  const optionsById = new Map(q.options.map((o) => [o.id, o]));
  const correct = isCorrect(q);
  const absoluteIndex = session.questionIds.indexOf(q.id);

  const stateFor = (optionId: number): OptionState => {
    const o = optionsById.get(optionId);
    if (o?.isCorrect) return "correct";
    if (optionId === chosen) return "wrong";
    return "dimmed";
  };

  const footer = (
    <View
      className="flex-row items-center gap-3 border-t border-line bg-surface px-screen pt-3 pb-3 dark:border-line-dark dark:bg-surface-dark"
    >
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={t("mockOffline.run.previous")}
        variant="tonal"
        size={48}
        disabled={safePos === 0}
        onPress={() => setPos(safePos - 1)}
      />
      <Text variant="label" tone="muted" align="center" className="flex-1">
        {t("mockOffline.common.questionOf", { n: safePos + 1, total: visible.length })}
      </Text>
      <IconButton
        icon={ChevronRight}
        accessibilityLabel={t("mockOffline.run.next")}
        variant="tonal"
        size={48}
        disabled={safePos >= visible.length - 1}
        onPress={() => setPos(safePos + 1)}
      />
    </View>
  );

  return (
    <Screen header={<View>{header}{filterBar}</View>} footer={footer} padded={false}>
      <ScrollView ref={scrollRef} contentContainerClassName="gap-4 px-screen pb-8 pt-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="caption" tone="muted">
            {t("mockOffline.common.questionN", { n: absoluteIndex + 1 })}
          </Text>
          {chosen == null ? (
            <Badge label={t("mockOffline.answers.notAnswered")} tone="neutral" />
          ) : correct ? (
            <Badge label={t("mockOffline.answers.correct")} tone="success" />
          ) : (
            <Badge label={t("mockOffline.answers.wrong")} tone="danger" />
          )}
        </View>
        <Text variant="h3" accessibilityRole="header">
          {q.text}
        </Text>
        {q.mediaKey ? (
          <QuestionImage mediaKey={q.mediaKey} alt={t("mockOffline.common.questionImage")} />
        ) : null}
        <View className="gap-3">
          {order.map((oid, i) => {
            const o = optionsById.get(oid);
            if (!o) return null;
            return (
              <OptionCard
                key={oid}
                index={i}
                text={o.text}
                state={stateFor(oid)}
                imageSource={o.mediaKey ? resolveMedia(o.mediaKey) : null}
                disabled
              />
            );
          })}
        </View>
        {chosen != null && !correct ? (
          <Text variant="caption" tone="muted">
            {t("mockOffline.answers.yourAnswerHint")}
          </Text>
        ) : null}

        {q.explanation ? (
          <Card variant="tonal" className="gap-2">
            <View className="flex-row items-center gap-2">
              <Lightbulb size={18} color={colors.accentText} />
              <Text variant="label">{t("mockOffline.answers.explanation")}</Text>
            </View>
            <MarkdownView source={q.explanation} compact />
          </Card>
        ) : null}

        {q.primarySection ? (
          <Button
            title={t("mockOffline.answers.readInBook", { chapter: q.primarySection.bookNumber, lesson: q.primarySection.lesson })}
            icon={BookOpen}
            variant="secondary"
            fullWidth
            onPress={() => navigation.navigate("SectionReader", { sectionId: q.primarySection!.id })}
          />
        ) : null}

        <ReportQuestionLink questionId={q.id} page="MockAnswers" />
      </ScrollView>
    </Screen>
  );
}
