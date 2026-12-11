import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Flag } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface QuestionGridProps {
  questionIds: number[];
  answers: Record<string, number>;
  marked: number[];
  currentIndex?: number | null;
  onSelect: (index: number) => void;
}

/**
 * Numbered navigator: filled = answered, outlined = unanswered,
 * amber flag = marked for review, ring = current question.
 */
export function QuestionGrid({ questionIds, answers, marked, currentIndex, onSelect }: QuestionGridProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const markedSet = new Set(marked);
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {questionIds.map((qid, i) => {
        const answered = answers[String(qid)] != null;
        const isMarked = markedSet.has(qid);
        const current = currentIndex === i;
        const state = answered ? t("mockOffline.grid.answered") : t("mockOffline.grid.unanswered");
        return (
          <Pressable
            key={qid}
            onPress={() => onSelect(i)}
            accessibilityRole="button"
            accessibilityLabel={`${t("mockOffline.common.questionN", { n: i + 1 })}, ${state}${
              isMarked ? `, ${t("mockOffline.grid.marked")}` : ""
            }`}
            accessibilityState={{ selected: current }}
            className={cn(
              "h-12 w-12 items-center justify-center rounded-control border-2",
              answered
                ? "border-primary bg-primary dark:border-primary-dark dark:bg-primary-dark"
                : "border-line bg-surface dark:border-line-dark dark:bg-surface-dark",
              current && "border-accent dark:border-accent-dark",
            )}
          >
            <Text variant="label" className={answered ? "text-white dark:text-ink" : "text-ink dark:text-ink-dark"}>
              {i + 1}
            </Text>
            {isMarked ? (
              <View className="absolute -right-1.5 -top-1.5 h-5 w-5 items-center justify-center rounded-full bg-accent">
                <Flag size={11} color="#0F172A" strokeWidth={2.6} fill="#0F172A" />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Legend row explaining the grid states. */
export function QuestionGridLegend() {
  const { t } = useTranslation();
  const Item = ({ swatch, label }: { swatch: string; label: string }) => (
    <View className="flex-row items-center gap-1.5">
      <View className={cn("h-4 w-4 rounded", swatch)} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-2">
      <Item swatch="bg-primary dark:bg-primary-dark" label={t("mockOffline.grid.answered")} />
      <Item swatch="border-2 border-line dark:border-line-dark" label={t("mockOffline.grid.unanswered")} />
      <Item swatch="bg-accent" label={t("mockOffline.grid.marked")} />
      <Item swatch="border-2 border-accent" label={t("mockOffline.grid.current")} />
    </View>
  );
}
