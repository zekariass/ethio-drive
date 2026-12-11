import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { CircleAlert, CircleCheck, Flag, PencilLine, Send } from "lucide-react-native";
import {
  Button,
  Card,
  Dialog,
  ErrorState,
  Header,
  IconTile,
  LoadingState,
  Screen,
  StatTile,
  Text,
} from "@/components/ui";
import { MockTimer } from "@/components/mock/MockTimer";
import { QuestionGrid, QuestionGridLegend } from "@/components/mock/QuestionGrid";
import { finishedMockSessions, resetToResults, secondsLeft } from "@/components/mock/mockUtils";
import { submitMock, userRepo, type MockSession } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import { haptics } from "@/utils/haptics";

type Route = RouteProp<RootStackParamList, "MockReview">;

/**
 * Pre-submit overview: answered / unanswered / marked, jump back to any
 * question, and Submit (confirm dialog warns about unanswered questions).
 */
export function MockReviewScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { sessionId } = useRoute<Route>().params;

  const [session, setSession] = useState<MockSession | null>(null);
  const [error, setError] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await userRepo.getMockSession(sessionId);
      if (!s) return setError(true);
      if (s.status !== "in_progress") {
        finishedMockSessions.add(sessionId);
        navigation.dispatch(resetToResults(sessionId));
        return;
      }
      setSession(s);
      setRemaining(secondsLeft(s.deadlineAt));
      setError(false);
    } catch {
      setError(true);
    }
  }, [sessionId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Display only: the test screen below this one owns auto-submit at zero.
  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setRemaining(secondsLeft(session.deadlineAt)), 1000);
    return () => clearInterval(id);
  }, [session]);

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    finishedMockSessions.add(sessionId);
    try {
      await submitMock(sessionId);
      haptics.success();
    } catch {
      // grading is local; results screen re-reads the session
    }
    setConfirm(false);
    navigation.dispatch(resetToResults(sessionId));
  };

  const jumpTo = async (index: number) => {
    await userRepo.saveMockState(sessionId, { currentIndex: index }).catch(() => {});
    navigation.popTo("MockTest", { sessionId });
  };

  if (error) {
    return (
      <Screen header={<Header title={t("mockOffline.review.title")} onBack={() => navigation.goBack()} />}>
        <ErrorState onRetry={load} />
      </Screen>
    );
  }
  if (!session) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  const total = session.questionIds.length;
  const answered = session.questionIds.filter((id) => session.answers[String(id)] != null).length;
  const unanswered = total - answered;
  const firstUnanswered = session.questionIds.findIndex((id) => session.answers[String(id)] == null);

  return (
    <Screen
      scroll
      header={
        <Header
          title={t("mockOffline.review.title")}
          subtitle={t("mockOffline.review.subtitle")}
          onBack={() => navigation.goBack()}
          right={<MockTimer seconds={remaining} />}
        />
      }
      footer={
        <View className="gap-2 px-screen pb-2 pt-3">
          <Button title={t("mockOffline.review.submit")} icon={Send} size="lg" fullWidth onPress={() => setConfirm(true)} />
          <Button title={t("mockOffline.review.backToTest")} variant="ghost" fullWidth onPress={() => navigation.goBack()} />
        </View>
      }
      contentClassName="gap-4"
    >
      <View className="flex-row gap-3">
        <StatTile className="flex-1" icon={CircleCheck} tone="success" label={t("mockOffline.grid.answered")} value={String(answered)} />
        <StatTile className="flex-1" icon={CircleAlert} tone="danger" label={t("mockOffline.grid.unanswered")} value={String(unanswered)} />
        <StatTile className="flex-1" icon={Flag} tone="accent" label={t("mockOffline.grid.marked")} value={String(session.marked.length)} />
      </View>

      {unanswered > 0 ? (
        <Card variant="tonal" className="flex-row items-center gap-3">
          <IconTile icon={PencilLine} tone="accent" size={40} />
          <View className="flex-1 gap-0.5">
            <Text variant="label">{t("mockOffline.review.unansweredTitle", { count: unanswered })}</Text>
            <Text variant="caption" tone="muted">
              {t("mockOffline.review.unansweredHint")}
            </Text>
          </View>
          <Button title={t("mockOffline.review.goFirst")} size="sm" variant="secondary" onPress={() => jumpTo(firstUnanswered)} />
        </Card>
      ) : null}

      <Card variant="outlined" className="gap-4">
        <View className="gap-1">
          <Text variant="h3">{t("mockOffline.review.allQuestions")}</Text>
          <Text variant="caption" tone="muted">
            {t("mockOffline.review.tapToOpen")}
          </Text>
        </View>
        <QuestionGridLegend />
        <QuestionGrid
          questionIds={session.questionIds}
          answers={session.answers}
          marked={session.marked}
          currentIndex={-1}
          onSelect={jumpTo}
        />
      </Card>

      <Dialog
        visible={confirm}
        onClose={() => !submitting && setConfirm(false)}
        title={t("mockOffline.review.confirmTitle")}
        message={
          unanswered > 0
            ? t("mockOffline.review.confirmUnanswered", { count: unanswered })
            : t("mockOffline.review.confirmAll")
        }
        icon={<IconTile icon={unanswered > 0 ? CircleAlert : Send} tone={unanswered > 0 ? "accent" : "primary"} />}
        actions={
          <>
            <Button title={t("mockOffline.review.confirmSubmit")} onPress={submit} loading={submitting} fullWidth />
            <Button
              title={t("mockOffline.review.keepAnswering")}
              variant="ghost"
              disabled={submitting}
              fullWidth
              onPress={() => setConfirm(false)}
            />
          </>
        }
      />
    </Screen>
  );
}
