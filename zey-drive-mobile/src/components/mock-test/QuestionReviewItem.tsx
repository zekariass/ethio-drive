import { memo, useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { CircleCheck, CircleX, Lightbulb } from "lucide-react-native";
import { Badge, Card, OptionCard, Text } from "@/components/ui";
import { AssetRenderer } from "@/components/revision";
import { useResolvedTheme } from "@/hooks/useResolvedTheme";
import { sortAssets } from "@/utils/content-utils";
import { getAssetUrl } from "@/utils/asset-url";
import type { MockTestQuestionResult } from "@/types/mock-test";
import { ExplanationHtml } from "./ExplanationHtml";
import { getLocalizedString } from "./mockTestUtils";

export interface QuestionReviewItemProps {
  item: MockTestQuestionResult;
  /** 0-based position in the list shown. */
  index: number;
  total: number;
  languageCode: string;
}

/**
 * One reviewed question: your answer (correct/wrong), the correct answer when you
 * missed it, and the explanation. Needs <ExplanationHtmlProvider> above it.
 */
export const QuestionReviewItem = memo(function QuestionReviewItem({
  item: q,
  index,
  total,
  languageCode,
}: QuestionReviewItemProps) {
  const { t } = useTranslation();
  const { colors } = useResolvedTheme();

  const questionText = getLocalizedString(q.question?.question ?? "", q.question?.translations, languageCode, [
    "text",
    "question",
  ]);
  const yourAnswerText = q.selectedOption
    ? getLocalizedString(q.selectedOption.text ?? "", q.selectedOption.translations, languageCode, ["text"])
    : "";
  const correctAnswerText = q.correctOption
    ? getLocalizedString(q.correctOption.text ?? "", q.correctOption.translations, languageCode, ["text"])
    : "";
  const explanationText = getLocalizedString(q.explanation?.text ?? "", q.explanation?.translations, languageCode, [
    "text",
    "explanation",
  ]);
  const questionAssets = useMemo(() => sortAssets(q.question?.assets ?? []), [q.question?.assets]);
  const explanationAssets = useMemo(() => sortAssets(q.explanation?.assets ?? []), [q.explanation?.assets]);
  const answered = !!q.selectedOption && (!!yourAnswerText || !!q.selectedOption.asset?.url);

  return (
    <Card padding="none" className="mb-3">
      <View className="flex-row items-center justify-between px-4 pt-4">
        <Text variant="caption" tone="muted">
          {t("mockTest.result.questionOf", { current: index + 1, total })}
        </Text>
        <Badge
          label={q.isCorrect ? t("mockTest.common.correct") : t("mockTest.common.incorrect")}
          tone={q.isCorrect ? "success" : "danger"}
          icon={q.isCorrect ? CircleCheck : CircleX}
        />
      </View>

      {questionAssets.length > 0 ? (
        <View className="mx-4 mt-3 overflow-hidden rounded-control">
          <AssetRenderer assets={questionAssets} />
        </View>
      ) : null}

      <Text variant="bodyStrong" className="px-4 pb-3 pt-2">
        {questionText}
      </Text>

      <View className="gap-2 px-4 pb-4">
        <Text variant="captionStrong" tone="muted">
          {t("mockTest.result.yourAnswer")}
        </Text>
        {answered ? (
          <OptionCard
            index={0}
            text={yourAnswerText}
            imageUri={q.selectedOption?.asset?.url ? getAssetUrl(q.selectedOption.asset.url) : null}
            state={q.isCorrect ? "correct" : "wrong"}
            haptic={false}
          />
        ) : (
          <View className="rounded-card border-2 border-dashed border-line px-4 py-3 dark:border-line-dark">
            <Text variant="callout" tone="muted">
              {t("mockTest.result.notAnswered")}
            </Text>
          </View>
        )}

        {!q.isCorrect && (correctAnswerText || q.correctOption?.asset?.url) ? (
          <>
            <Text variant="captionStrong" tone="muted" className="mt-1">
              {t("mockTest.result.correctAnswer")}
            </Text>
            <OptionCard
              index={1}
              text={correctAnswerText}
              imageUri={q.correctOption?.asset?.url ? getAssetUrl(q.correctOption.asset.url) : null}
              state="correct"
              haptic={false}
            />
            {/* M-2: link to book section (Read in book §x) — deep-link this wrong answer to its book section once the local content pack maps questions to sections. */}
          </>
        ) : null}
      </View>

      {explanationText || explanationAssets.length > 0 ? (
        <View className="mx-4 mb-4 rounded-control bg-surface-muted p-3 dark:bg-surface-muted-dark">
          <View className="mb-1 flex-row items-center gap-1.5">
            <Lightbulb size={16} color={colors.accentText} strokeWidth={2.2} />
            <Text variant="captionStrong" tone="accent">
              {t("mockTest.result.explanation")}
            </Text>
          </View>
          {explanationText ? <ExplanationHtml html={explanationText} /> : null}
          {explanationAssets.length > 0 ? (
            <View className="mt-2">
              <AssetRenderer assets={explanationAssets} />
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
});
