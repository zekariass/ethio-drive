import { useCallback } from "react";
import { Pressable, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BookOpen, CircleCheck, CircleX, PartyPopper, RotateCcw, Target, FlagOff } from "lucide-react-native";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  ProgressRing,
  Screen,
  ScreenFooter,
  SectionHeader,
  Skeleton,
  Text,
  OPTION_LETTERS,
} from "@/components/ui";
import { usePracticeStarter } from "@/components/practice/usePracticeStarter";
import { MediaImage } from "@/components/media/MediaImage";
import { QuestionImage } from "@/components/media/QuestionImage";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { contentRepo, useLocalQuery, userRepo, type PracticeSession, type QuestionRow } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

interface SummaryData {
  session: PracticeSession;
  questions: QuestionRow[];
}

async function loadSummary(sessionId: string): Promise<SummaryData | null> {
  const session = await userRepo.getPracticeSession(sessionId);
  if (!session) return null;
  const questions = await contentRepo.getQuestions(session.questionIds);
  return { session, questions };
}

export function PracticeSummaryScreen() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, "PracticeSummary">>();
  const { start, busyKey, dialog } = usePracticeStarter();

  const { data, loading, error, refetch } = useLocalQuery(() => loadSummary(params.sessionId), [params.sessionId], [
    "practice",
  ]);

  const backToPractice = useCallback(() => navigation.navigate("Tabs", { screen: "Practice" }), [navigation]);
  const header = <Header title={t("practiceOffline.summary.title")} onClose={backToPractice} />;

  if (loading && !data) {
    return (
      <Screen header={header}>
        <View className="items-center gap-4 pt-6">
          <Skeleton width={160} height={160} radius={80} />
          <Skeleton height={72} radius={16} />
          <Skeleton height={96} radius={16} />
        </View>
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen header={header}>
        <ErrorState title={t("practiceOffline.errors.loadTitle")} message={t("practiceOffline.errors.loadMessage")} onRetry={refetch} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen header={header}>
        <EmptyState
          icon={FlagOff}
          title={t("practiceOffline.session.notFound")}
          actionLabel={t("practiceOffline.summary.backToPractice")}
          onAction={backToPractice}
        />
      </Screen>
    );
  }

  const { session, questions } = data;
  const total = questions.length;
  const answers = session.answers;
  const answered = questions.filter((q) => answers[String(q.id)] != null);
  const correct = answered.filter((q) => q.options.find((o) => o.id === answers[String(q.id)])?.isCorrect).length;
  const wrong = answered.filter((q) => !q.options.find((o) => o.id === answers[String(q.id)])?.isCorrect);
  const accuracy = answered.length ? correct / answered.length : null;
  const great = accuracy != null && accuracy >= 0.8;

  const letterFor = (q: QuestionRow, optionId: number) => {
    const order = session.optionOrder[String(q.id)];
    const idx = order ? order.indexOf(optionId) : q.options.findIndex((o) => o.id === optionId);
    return idx >= 0 ? OPTION_LETTERS[idx] ?? "" : "";
  };

  const again = () =>
    start({
      mode: session.mode,
      topicId: session.topicId ?? undefined,
      title: session.title ?? undefined,
      key: "again",
      replace: true,
    });
  const mistakes = () =>
    start({ mode: "mistakes", title: t("practiceOffline.modes.mistakes"), key: "mistakes", replace: true });

  return (
    <Screen
      scroll
      header={header}
      footer={
        <ScreenFooter className="gap-3">
          {wrong.length > 0 ? (
            <Button
              title={t("practiceOffline.summary.practiseMistakes")}
              icon={CircleX}
              loading={busyKey === "mistakes"}
              onPress={mistakes}
              fullWidth
            />
          ) : null}
          <View className="flex-row gap-3">
            <Button
              title={t("practiceOffline.summary.practiseAgain")}
              variant="secondary"
              icon={RotateCcw}
              loading={busyKey === "again"}
              onPress={again}
              className="flex-1"
            />
            <Button
              title={t("practiceOffline.summary.backToPractice")}
              variant={wrong.length > 0 ? "ghost" : "primary"}
              onPress={backToPractice}
              className="flex-1"
            />
          </View>
        </ScreenFooter>
      }
      contentClassName="gap-5 pb-6"
    >
      <View className="items-center gap-3 pt-4">
        <ProgressRing
          value={accuracy}
          size={168}
          strokeWidth={14}
          tone={accuracy == null ? "primary" : great ? "success" : accuracy >= 0.5 ? "accent" : "danger"}
          label={t("practiceOffline.summary.accuracy")}
        />
        {session.title ? (
          <Text variant="label" tone="muted" align="center">
            {session.title}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-2">
          {great ? <PartyPopper size={20} color={colors.success} /> : <Target size={20} color={colors.primary} />}
          <Text variant="h3" weight="semibold" align="center">
            {great ? t("practiceOffline.summary.great") : t("practiceOffline.summary.keepGoing")}
          </Text>
        </View>
      </View>

      <Card variant="outlined" padding="md">
        <View className="flex-row">
          <Stat label={t("practiceOffline.summary.answered")} value={`${answered.length} / ${total}`} />
          <Stat label={t("practiceOffline.summary.correct")} value={String(correct)} tone="success" />
          <Stat label={t("practiceOffline.summary.wrong")} value={String(wrong.length)} tone="danger" />
        </View>
      </Card>

      <View className="gap-3">
        <SectionHeader title={t("practiceOffline.summary.reviewMistakes")} />
        {wrong.length === 0 ? (
          <Card variant="tonal" padding="md">
            <View className="flex-row items-center gap-3">
              <CircleCheck size={24} color={colors.success} />
              <Text variant="body" className="flex-1">
                {t("practiceOffline.summary.noMistakes")}
              </Text>
            </View>
          </Card>
        ) : (
          wrong.map((q) => {
            const chosen = q.options.find((o) => o.id === answers[String(q.id)]);
            const right = q.options.find((o) => o.isCorrect);
            return (
              <Card key={q.id} variant="outlined" padding="md">
                <View className="gap-3">
                  <Text variant="bodyStrong">{q.text}</Text>
                  {q.mediaKey ? (
                    <QuestionImage mediaKey={q.mediaKey} alt={t("practiceOffline.session.imageAlt")} maxWidth={240} />
                  ) : null}
                  {chosen ? (
                    <AnswerLine
                      icon={<CircleX size={18} color={colors.danger} />}
                      label={t("practiceOffline.summary.yourAnswer")}
                      text={`${letterFor(q, chosen.id)}  ${chosen.text}`}
                      tone="danger"
                      mediaKey={chosen.mediaKey}
                      imageAlt={t("practiceOffline.session.imageAlt")}
                    />
                  ) : null}
                  {right ? (
                    <AnswerLine
                      icon={<CircleCheck size={18} color={colors.success} />}
                      label={t("practiceOffline.summary.correctAnswer")}
                      text={`${letterFor(q, right.id)}  ${right.text}`}
                      tone="success"
                      mediaKey={right.mediaKey}
                      imageAlt={t("practiceOffline.session.imageAlt")}
                    />
                  ) : null}
                  {q.primarySection ? (
                    <Pressable
                      onPress={() => navigation.navigate("SectionReader", { sectionId: q.primarySection!.id })}
                      accessibilityRole="link"
                      accessibilityLabel={t("practiceOffline.session.readInBook", { chapter: q.primarySection.bookNumber, lesson: q.primarySection.lesson })}
                      className="min-h-[48px] flex-row items-center gap-2 self-start rounded-control px-1 active:opacity-70"
                    >
                      <BookOpen size={18} color={colors.primary} />
                      <Text variant="label" tone="primary">
                        {t("practiceOffline.session.readInBook", { chapter: q.primarySection.bookNumber, lesson: q.primarySection.lesson })}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
      </View>
      {dialog}
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "success" | "danger" }) {
  return (
    <View className="flex-1 items-center gap-1">
      <Text variant="h3" weight="bold" tone={tone ?? "default"}>
        {value}
      </Text>
      <Text variant="caption" tone="muted" align="center">
        {label}
      </Text>
    </View>
  );
}

function AnswerLine({
  icon,
  label,
  text,
  tone,
  mediaKey,
  imageAlt,
}: {
  icon: React.ReactNode;
  label: string;
  text: string;
  tone: "success" | "danger";
  /** the option's picture (a sign), shown under the text */
  mediaKey?: string | null;
  imageAlt?: string;
}) {
  return (
    <View className="flex-row gap-2">
      <View className="pt-0.5">{icon}</View>
      <View className="flex-1">
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text variant="body" tone={tone}>
          {text}
        </Text>
        {mediaKey ? (
          <View className="mt-2 self-start">
            <MediaImage mediaKey={mediaKey} alt={imageAlt} width={140} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
