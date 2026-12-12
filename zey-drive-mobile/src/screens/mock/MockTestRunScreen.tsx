import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlarmClock, ChevronLeft, ChevronRight, ClipboardList, Flag, LayoutGrid, LogOut, X } from "lucide-react-native";
import {
  Button,
  Dialog,
  ErrorState,
  IconButton,
  LoadingState,
  OptionCard,
  ProgressBar,
  Screen,
  Sheet,
  Text,
  cn,
} from "@/components/ui";
import { MediaImage } from "@/components/media/MediaImage";
import { MockTimer, TIMER_DANGER_SEC, TIMER_WARN_SEC } from "@/components/mock/MockTimer";
import { QuestionGrid, QuestionGridLegend } from "@/components/mock/QuestionGrid";
import { finishedMockSessions, resetToResults, secondsLeft } from "@/components/mock/mockUtils";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { contentRepo, resolveMedia, submitMock, userRepo, useOfflineStore, type MockSession, type QuestionRow } from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";
import { haptics } from "@/utils/haptics";

type Route = RouteProp<RootStackParamList, "MockTest">;

/**
 * The running mock test. Every change is written to user.db at once, so the
 * test survives the app being killed; the timer is derived from the stored
 * deadline and auto-submits at zero. No correctness feedback is shown.
 */
export function MockTestRunScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<AppNavigation>();
  const { sessionId } = useRoute<Route>().params;
  const insets = useSafeAreaInsets();
  const { colors } = useResolvedTheme();
  const contentReady = useOfflineStore((s) => s.contentReady);

  const [session, setSession] = useState<MockSession | null>(null);
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [marked, setMarked] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [gridOpen, setGridOpen] = useState(false);
  const [leaveAction, setLeaveAction] = useState<null | (() => void)>(null);
  const [warning, setWarning] = useState<null | "five" | "one">(null);
  const [submitting, setSubmitting] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const warned = useRef({ five: false, one: false });
  const submittingRef = useRef(false);
  const questionsLoaded = useRef(false);

  const persist = useCallback(
    (patch: { answers?: Record<string, number>; marked?: number[]; currentIndex?: number }) => {
      writeQueue.current = writeQueue.current
        .then(() => userRepo.saveMockState(sessionId, patch))
        .catch(() => {});
      return writeQueue.current;
    },
    [sessionId],
  );

  const finish = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    finishedMockSessions.add(sessionId);
    try {
      await writeQueue.current;
      await submitMock(sessionId);
    } catch {
      // grading is local; a failure here leaves the session resumable
    }
    navigation.dispatch(resetToResults(sessionId));
  }, [navigation, sessionId]);

  // Load (and reload on focus: the review screen may have moved the cursor).
  const load = useCallback(async () => {
    try {
      const s = await userRepo.getMockSession(sessionId);
      if (!s) {
        setLoadError(true);
        return;
      }
      if (s.status !== "in_progress") {
        finishedMockSessions.add(sessionId);
        navigation.dispatch(resetToResults(sessionId));
        return;
      }
      setSession(s);
      setAnswers(s.answers);
      setMarked(s.marked);
      setIndex(Math.min(Math.max(0, s.currentIndex), Math.max(0, s.questionIds.length - 1)));
      setRemaining(secondsLeft(s.deadlineAt));
      if (!questionsLoaded.current) {
        setQuestions(await contentRepo.getQuestions(s.questionIds));
        questionsLoaded.current = true;
      }
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [sessionId, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (contentReady) load();
    }, [contentReady, load]),
  );

  // Timer from the stored deadline (also correct after background / restart).
  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const left = secondsLeft(session.deadlineAt);
      setRemaining(left);
      if (left <= 0) {
        finish();
        return;
      }
      if (left <= TIMER_DANGER_SEC && !warned.current.one) {
        warned.current.one = true;
        warned.current.five = true;
        setWarning("one");
        haptics.error();
      } else if (left <= TIMER_WARN_SEC && !warned.current.five) {
        warned.current.five = true;
        setWarning("five");
        haptics.light();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    const sub = AppState.addEventListener("change", (st) => st === "active" && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [session, finish]);

  useEffect(() => {
    if (!warning) return;
    const id = setTimeout(() => setWarning(null), 6000);
    return () => clearTimeout(id);
  }, [warning]);

  // Leaving keeps the test running (resumable from the Mock tab); confirm first.
  useEffect(() => {
    return navigation.addListener("beforeRemove", (e) => {
      if (finishedMockSessions.has(sessionId) || submittingRef.current) return;
      e.preventDefault();
      setLeaveAction(() => () => navigation.dispatch(e.data.action));
    });
  }, [navigation, sessionId]);

  const ordered = useMemo(() => {
    const byId = new Map(questions.map((q) => [q.id, q]));
    return (session?.questionIds ?? []).map((id) => byId.get(id)).filter((q): q is QuestionRow => !!q);
  }, [questions, session]);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(ordered.length - 1, i));
    setIndex(next);
    persist({ currentIndex: next });
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  if (loadError) {
    return (
      <Screen>
        <ErrorState title={t("mockOffline.run.loadErrorTitle")} message={t("mockOffline.run.loadError")} onRetry={load} />
      </Screen>
    );
  }
  if (!session || ordered.length === 0) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  const q = ordered[index];
  const qKey = String(q.id);
  const optionIds = session.optionOrder[qKey] ?? q.options.map((o) => o.id);
  const optionsById = new Map(q.options.map((o) => [o.id, o]));
  const selected = answers[qKey];
  const isMarked = marked.includes(q.id);
  const answeredCount = session.questionIds.filter((id) => answers[String(id)] != null).length;
  const isLast = index === ordered.length - 1;

  const choose = (optionId: number) => {
    haptics.selection();
    const next = { ...answers, [qKey]: optionId };
    setAnswers(next);
    persist({ answers: next });
  };

  const toggleMark = () => {
    haptics.light();
    const next = isMarked ? marked.filter((id) => id !== q.id) : [...marked, q.id];
    setMarked(next);
    persist({ marked: next });
  };

  const openReview = async () => {
    await writeQueue.current;
    navigation.navigate("MockReview", { sessionId });
  };

  const header = (
    <View className="gap-3 border-b border-line bg-surface px-screen pb-3 pt-2 dark:border-line-dark dark:bg-surface-dark">
      <View className="flex-row items-center gap-2">
        <IconButton icon={X} accessibilityLabel={t("mockOffline.run.leave")} onPress={() => navigation.goBack()} />
        <View className="flex-1">
          <Text variant="label">{t("mockOffline.common.questionOf", { n: index + 1, total: ordered.length })}</Text>
          <Text variant="caption" tone="muted">
            {t("mockOffline.run.answeredOf", { answered: answeredCount, total: ordered.length })}
          </Text>
        </View>
        <MockTimer seconds={remaining} />
        <IconButton icon={LayoutGrid} accessibilityLabel={t("mockOffline.run.navigator")} onPress={() => setGridOpen(true)} variant="tonal" />
      </View>
      <ProgressBar value={answeredCount / ordered.length} />
    </View>
  );

  const footer = (
    <View
      className="flex-row items-center gap-2 border-t border-line bg-surface px-screen pt-3 dark:border-line-dark dark:bg-surface-dark"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
    >
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={t("mockOffline.run.previous")}
        onPress={() => goTo(index - 1)}
        disabled={index === 0}
        variant="tonal"
        size={48}
      />
      <Button
        title={isMarked ? t("mockOffline.run.unmark") : t("mockOffline.run.mark")}
        icon={Flag}
        variant="secondary"
        onPress={toggleMark}
        className={cn("flex-1", isMarked && "border-accent dark:border-accent-dark")}
      />
      {isLast ? (
        <Button title={t("mockOffline.run.finish")} icon={ClipboardList} onPress={openReview} className="flex-1" />
      ) : (
        <Button title={t("mockOffline.run.next")} iconRight={ChevronRight} onPress={() => goTo(index + 1)} className="flex-1" />
      )}
    </View>
  );

  return (
    <Screen header={header} footer={footer} edges={["top"]} padded={false}>
      {warning ? (
        <View className="mx-screen mt-3 flex-row items-center gap-2 rounded-control bg-accent-tint px-3 py-2.5 dark:bg-accent-tint-dark">
          <AlarmClock size={18} color={warning === "one" ? colors.danger : colors.accentText} />
          <Text variant="callout" tone={warning === "one" ? "danger" : "accent"} className="flex-1">
            {warning === "one" ? t("mockOffline.run.oneMinute") : t("mockOffline.run.fiveMinutes")}
          </Text>
        </View>
      ) : null}
      <ScrollView ref={scrollRef} contentContainerClassName="gap-4 px-screen pb-8 pt-4">
        <View className="flex-row items-center gap-2">
          <Text variant="caption" tone="muted">
            {t("mockOffline.common.questionN", { n: index + 1 })}
          </Text>
          {isMarked ? (
            <View className="flex-row items-center gap-1 rounded-full bg-accent-tint px-2 py-0.5 dark:bg-accent-tint-dark">
              <Flag size={12} color={colors.accentText} />
              <Text variant="caption" tone="accent">
                {t("mockOffline.grid.marked")}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="h3" accessibilityRole="header">
          {q.text}
        </Text>
        {q.mediaKey ? (
          <View className="items-center">
            <View style={{ width: "70%", maxWidth: 280 }}>
              <MediaImage mediaKey={q.mediaKey} alt={t("mockOffline.common.questionImage")} />
            </View>
          </View>
        ) : null}
        <View className="gap-3">
          {optionIds.map((oid, i) => {
            const o = optionsById.get(oid);
            if (!o) return null;
            return (
              <OptionCard
                key={oid}
                index={i}
                text={o.text}
                state={selected === oid ? "selected" : "idle"}
                imageSource={o.mediaKey ? resolveMedia(o.mediaKey) : null}
                onPress={() => choose(oid)}
              />
            );
          })}
        </View>
      </ScrollView>

      <Sheet
        visible={gridOpen}
        onClose={() => setGridOpen(false)}
        title={t("mockOffline.run.navigator")}
        subtitle={t("mockOffline.run.answeredOf", { answered: answeredCount, total: ordered.length })}
        footer={
          <Button
            title={t("mockOffline.run.reviewAndSubmit")}
            icon={ClipboardList}
            fullWidth
            onPress={() => {
              setGridOpen(false);
              setTimeout(openReview, 250);
            }}
          />
        }
      >
        <View className="gap-4 pb-2">
          <QuestionGridLegend />
          <QuestionGrid
            questionIds={session.questionIds}
            answers={answers}
            marked={marked}
            currentIndex={index}
            onSelect={(i) => {
              setGridOpen(false);
              goTo(i);
            }}
          />
        </View>
      </Sheet>

      <Dialog
        visible={!!leaveAction}
        onClose={() => setLeaveAction(null)}
        title={t("mockOffline.run.leaveTitle")}
        message={t("mockOffline.run.leaveMessage")}
        actions={
          <>
            <Button title={t("mockOffline.run.keepGoing")} onPress={() => setLeaveAction(null)} fullWidth />
            <Button
              title={t("mockOffline.run.leave")}
              icon={LogOut}
              variant="ghost"
              fullWidth
              onPress={() => {
                const go = leaveAction;
                setLeaveAction(null);
                writeQueue.current.finally(() => go?.());
              }}
            />
          </>
        }
      />

      <Dialog visible={submitting} onClose={() => {}} title={t("mockOffline.run.submitting")} />
    </Screen>
  );
}
