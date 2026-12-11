import { memo } from "react";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ListChecks } from "lucide-react-native";
import { Button, Sheet, Text, cn } from "@/components/ui";
import type { MockTestAnswer, MockTestQuestionDetail } from "@/types/mock-test";

export interface QuestionNavigatorSheetProps {
  visible: boolean;
  onClose: () => void;
  questions: MockTestQuestionDetail[];
  answers: Record<number, MockTestAnswer>;
  currentIndex: number;
  /** Jump to a question (sheet closes). */
  onSelect: (index: number) => void;
  /** Opens the submit confirmation. */
  onReviewSubmit: () => void;
}

type CellState = "current" | "answered" | "unanswered";

const cellClass: Record<CellState, string> = {
  current: "border-2 border-primary bg-surface dark:border-primary-dark dark:bg-surface-dark",
  answered: "border border-primary-tint bg-primary-tint dark:border-primary-tint-dark dark:bg-primary-tint-dark",
  unanswered: "border border-line bg-surface-muted dark:border-line-dark dark:bg-surface-muted-dark",
};

const NavCell = memo(function NavCell({
  index,
  state,
  onPress,
}: {
  index: number;
  state: CellState;
  onPress: (index: number) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: state === "current" }}
      onPress={() => onPress(index)}
      className={cn("h-12 w-12 items-center justify-center rounded-control active:opacity-80", cellClass[state])}
    >
      <Text variant="label" tone={state === "unanswered" ? "muted" : "primary"}>
        {index + 1}
      </Text>
    </Pressable>
  );
});

function LegendDot({ state, label }: { state: CellState; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={cn("h-4 w-4 rounded", cellClass[state])} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/** Bottom sheet with a numbered grid of every question and a "Review & submit" action. */
export function QuestionNavigatorSheet({
  visible,
  onClose,
  questions,
  answers,
  currentIndex,
  onSelect,
  onReviewSubmit,
}: QuestionNavigatorSheetProps) {
  const { t } = useTranslation();
  const answered = questions.reduce((n, q) => (answers[q.questionId] ? n + 1 : n), 0);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("mockTest.screen.questions")}
      subtitle={t("mockTest.screen.navigatorSubtitle", { answered, total: questions.length })}
      footer={<Button title={t("mockTest.screen.reviewSubmit")} icon={ListChecks} onPress={onReviewSubmit} />}
    >
      <View className="mb-4 flex-row flex-wrap gap-4">
        <LegendDot state="answered" label={t("mockTest.screen.legendAnswered")} />
        <LegendDot state="current" label={t("mockTest.screen.legendCurrent")} />
        <LegendDot state="unanswered" label={t("mockTest.screen.legendUnanswered")} />
      </View>
      <View className="flex-row flex-wrap gap-2">
        {questions.map((q, i) => (
          <NavCell
            key={q.questionId}
            index={i}
            state={i === currentIndex ? "current" : answers[q.questionId] ? "answered" : "unanswered"}
            onPress={onSelect}
          />
        ))}
      </View>
    </Sheet>
  );
}
