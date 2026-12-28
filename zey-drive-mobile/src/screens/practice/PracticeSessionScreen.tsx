import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Flag, FlagOff, Check, Lock } from "lucide-react-native";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Header,
  OptionCard,
  ProgressBar,
  Screen,
  ScreenFooter,
  Skeleton,
  Text,
  type OptionState,
} from "@/components/ui";
import { ReportQuestionLink } from "@/components/report/ReportQuestionLink";
import { QuestionImage } from "@/components/media/QuestionImage";
import { AnswerFeedback } from "@/components/practice/AnswerFeedback";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import {
  answerPractice,
  contentRepo,
  isTopicLocked,
  optionOrderFor,
  resolveMedia,
  useEntitlement,
  userRepo,
  type PracticeSession,
  type QuestionRow,
} from "@/offline";
import type { AppNavigation, RootStackParamList } from "@/navigation/types";

type LoadState = "loading" | "ready" | "missing" | "error";

/**
 * One practice session, graded on the device. Each answer writes an attempt and
 * a PRACTICE_ATTEMPT outbox event; position and answers persist, so the session
 * resumes after the app is killed.
 */
export function PracticeSessionScreen() {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, "PracticeSession">>();
  const scrollRef = useRef<ScrollView>(null);

  const [state, setState] = useState<LoadState>("loading");
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [allQuestions, setQuestions] = useState<QuestionRow[]>([]);
  const ent = useEntitlement();
  // A session started while Premium only keeps the questions that are open now: Premium may have ended
  // since. Same rule as the section reader (locked when both the topic and its level-1 topic are).
  const questions = useMemo(
    () =>
      ent.premium
        ? allQuestions
        : allQuestions.filter((q) => !(isTopicLocked(ent, q.topicId) && isTopicLocked(ent, q.level1TopicId))),
    [allQuestions, ent],
  );
  const lockedOut = allQuestions.length > 0 && questions.length === 0;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const shownAt = useRef(Date.now());
  const fallbackOrder = useRef(new Map<number, number[]>());

  const load = useCallback(async () => {
    setState("loading");
    try {
      const s = await userRepo.getPracticeSession(params.sessionId);
      if (!s) return setState("missing");
      const qs = await contentRepo.getQuestions(s.questionIds);
      if (qs.length === 0) return setState("missing");
      const flags = await userRepo.getFlaggedSet(qs.map((q) => q.id));
      setSession(s);
      setQuestions(qs);
      setAnswers(s.answers);
      setFlagged(flags);
      setIndex(Math.min(Math.max(0, s.currentIndex), qs.length - 1));
      setState("ready");
    } catch (e) {
      if (__DEV__) console.warn("[practice] load failed", e);
      setState("error");
    }
  }, [params.sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  const question = questions[index] ?? null;
  const total = questions.length;
  // Fewer questions once locked ones are left out: stay on the last one that is still there.
  useEffect(() => {
    if (total > 0 && index >= total) setIndex(total - 1);
  }, [index, total]);
  const answeredCount = useMemo(() => questions.filter((q) => answers[String(q.id)] != null).length, [questions, answers]);

  // Reset the answer timer and remember the position whenever the question changes.
  useEffect(() => {
    shownAt.current = Date.now();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (session && state === "ready") userRepo.updatePracticeSession(session.id, { currentIndex: index }).catch(() => {});
  }, [index, session, state]);

  const orderedOptions = useMemo(() => {
    if (!question) return [];
    const byId = new Map(question.options.map((o) => [o.id, o]));
    let order = session?.optionOrder[String(question.id)]?.filter((id) => byId.has(id));
    if (!order || order.length !== question.options.length) {
      order = fallbackOrder.current.get(question.id);
      if (!order) {
        order = optionOrderFor(question);
        fallbackOrder.current.set(question.id, order);
      }
    }
    return order.map((id) => byId.get(id)!).filter(Boolean);
  }, [question, session]);

  const selected = question ? answers[String(question.id)] : undefined;
  const correctId = question?.options.find((o) => o.isCorrect)?.id ?? null;
  const answered = selected != null;

  const choose = async (optionId: number) => {
    if (!question || answered || saving) return;
    setSaving(true);
    setAnswers((a) => ({ ...a, [String(question.id)]: optionId }));
    try {
      await answerPractice({ session, question, selectedOptionId: optionId, timeMs: Date.now() - shownAt.current });
    } catch (e) {
      if (__DEV__) console.warn("[practice] answer failed", e);
    } finally {
      setSaving(false);
    }
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
  };

  const toggleFlag = async () => {
    if (!question) return;
    const next = !flagged.has(question.id);
    setFlagged((prev) => {
      const s = new Set(prev);
      if (next) s.add(question.id);
      else s.delete(question.id);
      return s;
    });
    await userRepo.setFlag(question.id, next).catch(() => {});
  };

  const finish = async () => {
    if (!session) return;
    await userRepo.updatePracticeSession(session.id, { status: "completed" }).catch(() => {});
    navigation.replace("PracticeSummary", { sessionId: session.id });
  };

  const stateFor = (optionId: number): OptionState => {
    if (!answered) return "idle";
    if (optionId === correctId) return "correct";
    if (optionId === selected) return "wrong";
    return "dimmed";
  };

  const isFlagged = question ? flagged.has(question.id) : false;
  const flagButton = question ? (
    <Pressable
      onPress={toggleFlag}
      accessibilityRole="button"
      accessibilityState={{ selected: isFlagged }}
      accessibilityLabel={isFlagged ? t("practiceOffline.session.unflag") : t("practiceOffline.session.flag")}
      hitSlop={6}
      className={
        isFlagged
          ? "h-12 w-12 items-center justify-center rounded-full bg-accent-tint dark:bg-accent-tint-dark"
          : "h-12 w-12 items-center justify-center rounded-full active:bg-surface-muted dark:active:bg-surface-muted-dark"
      }
    >
      <Flag
        size={22}
        color={isFlagged ? colors.accentText : colors.icon}
        fill={isFlagged ? colors.accent : "transparent"}
        strokeWidth={2.2}
      />
    </Pressable>
  ) : null;

  const header = (
    <Header
      title={total ? t("practiceOffline.session.counter", { current: index + 1, total }) : undefined}
      subtitle={session?.title ?? undefined}
      onBack={() => navigation.goBack()}
      right={flagButton}
    />
  );

  if (state !== "ready" || !question) {
    return (
      <Screen header={header}>
        {state === "loading" ? (
          <View className="gap-4 pt-4">
            <Skeleton height={28} width="80%" />
            <Skeleton height={180} radius={16} />
            <Skeleton height={64} radius={12} />
            <Skeleton height={64} radius={12} />
          </View>
        ) : state === "error" ? (
          <ErrorState onRetry={load} />
        ) : lockedOut ? (
          <EmptyState
            icon={Lock}
            title={t("practiceOffline.session.lockedTitle")}
            message={t("learnOffline.lockedMessage")}
            actionLabel={t("mockOffline.start.unlock")}
            onAction={() => navigation.navigate("PaywallScreen")}
          />
        ) : (
          <EmptyState
            icon={FlagOff}
            title={t("practiceOffline.session.notFound")}
            actionLabel={t("practiceOffline.summary.backToPractice")}
            onAction={() => navigation.navigate("Tabs", { screen: "Practice" })}
          />
        )}
      </Screen>
    );
  }

  const isLast = index === total - 1;
  const imageSource = question.mediaKey ? question.mediaKey : null;

  return (
    <Screen
      padded={false}
      edges={["top", "bottom"]}
      header={header}
      footer={
        <ScreenFooter className="flex-row gap-3">
          <Button
            title={t("practiceOffline.session.previous")}
            variant="secondary"
            icon={ChevronLeft}
            disabled={index === 0}
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
            className="flex-1"
          />
          {isLast ? (
            <Button title={t("practiceOffline.session.finish")} icon={Check} onPress={finish} className="flex-1" />
          ) : (
            <Button
              title={t("practiceOffline.session.next")}
              iconRight={ChevronRight}
              variant={answered ? "primary" : "secondary"}
              onPress={() => setIndex((i) => Math.min(total - 1, i + 1))}
              className="flex-1"
            />
          )}
        </ScreenFooter>
      }
    >
      <View className="px-screen pb-2 pt-1">
        <ProgressBar value={(index + 1) / total} height={6} accessibilityLabel={t("practiceOffline.session.counter", { current: index + 1, total })} />
        <Text variant="caption" tone="muted" className="mt-1.5">
          {t("practiceOffline.session.answeredCount", { count: answeredCount, total })}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-4 px-screen pb-8 pt-2"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row flex-wrap gap-2">
          {question.type === "TRUE_FALSE" ? <Badge label={t("practiceOffline.session.trueFalse")} tone="info" /> : null}
          {isFlagged ? <Badge label={t("practiceOffline.session.flagged")} tone="accent" icon={Flag} /> : null}
        </View>

        <Text variant="h3" weight="semibold" accessibilityRole="header">
          {question.text}
        </Text>

        {imageSource ? (
          <QuestionImage mediaKey={imageSource} alt={t("practiceOffline.session.imageAlt")} maxWidth={260} />
        ) : null}

        <View className="gap-3" accessibilityRole="radiogroup">
          {orderedOptions.map((o, i) => {
            // resolveMedia returns a bundled asset (number) or { uri }; OptionCard takes either.
            const src = o.mediaKey ? resolveMedia(o.mediaKey) : null;
            return (
              <OptionCard
                key={o.id}
                index={i}
                text={o.text}
                state={stateFor(o.id)}
                disabled={answered || saving}
                imageSource={src}
                onPress={() => choose(o.id)}
              />
            );
          })}
        </View>

        {answered ? (
          <AnswerFeedback
            isCorrect={selected === correctId}
            explanation={question.explanation}
            section={question.primarySection}
            onReadInBook={(sectionId) => navigation.navigate("SectionReader", { sectionId })}
          />
        ) : null}

        <ReportQuestionLink questionId={question.id} page="PracticeSession" />
      </ScrollView>
    </Screen>
  );
}
