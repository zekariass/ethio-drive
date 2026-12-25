import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, CircleCheck, CircleX, ChevronRight } from "lucide-react-native";
import { Text, cn } from "@/components/ui";
import { MarkdownView } from "@/components/markdown/MarkdownView";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";

export interface AnswerFeedbackProps {
  isCorrect: boolean;
  explanation: string;
  section: { id: number; bookNumber: string; lesson: number; title: string } | null;
  onReadInBook: (sectionId: number) => void;
}

/** Immediate result after answering: verdict, explanation (dialect Markdown) and "Read in the handbook". */
export function AnswerFeedback({ isCorrect, explanation, section, onReadInBook }: AnswerFeedbackProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();
  const Glyph = isCorrect ? CircleCheck : CircleX;

  return (
    <View
      accessibilityLiveRegion="polite"
      className={cn(
        "gap-3 rounded-card border p-4",
        isCorrect
          ? "border-success/30 bg-success-tint dark:border-success-dark/30 dark:bg-success-tint-dark"
          : "border-danger/30 bg-danger-tint dark:border-danger-dark/30 dark:bg-danger-tint-dark",
      )}
    >
      <View className="flex-row items-center gap-2">
        <Glyph size={22} color={isCorrect ? colors.success : colors.danger} strokeWidth={2.4} />
        <Text variant="h3" tone={isCorrect ? "success" : "danger"}>
          {isCorrect ? t("practiceOffline.session.correct") : t("practiceOffline.session.wrong")}
        </Text>
      </View>

      {explanation.trim() ? (
        <View className="gap-1.5">
          <Text variant="label" tone="muted">
            {t("practiceOffline.session.explanation")}
          </Text>
          <MarkdownView source={explanation} compact />
        </View>
      ) : null}

      {section ? (
        <Pressable
          onPress={() => onReadInBook(section.id)}
          accessibilityRole="link"
          accessibilityLabel={t("practiceOffline.session.readInBook", { chapter: section.bookNumber, lesson: section.lesson })}
          className="min-h-[48px] flex-row items-center gap-3 rounded-control bg-surface px-3 py-2 dark:bg-surface-dark active:opacity-80"
        >
          <BookOpen size={20} color={colors.primary} strokeWidth={2.2} />
          <View className="flex-1">
            <Text variant="label" tone="primary">
              {t("practiceOffline.session.readInBook", { chapter: section.bookNumber, lesson: section.lesson })}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {section.title}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}
