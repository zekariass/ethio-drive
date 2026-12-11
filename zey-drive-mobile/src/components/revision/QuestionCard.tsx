import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { BookOpen, Check, Lightbulb, Sparkles, X } from "lucide-react-native";
import { Badge, Button, Chip, Text } from "@/components/ui";
import { getLocalizedText, sortAssets } from "@/utils/content-utils";
import { OptionList } from "./OptionList";
import { ExplanationPanel } from "./ExplanationPanel";
import { TipsPanel } from "./TipsPanel";
import { AssetRenderer, ImageViewer } from "./ImageViewer";
import type { Question, Explanation, Tip } from "@/types/revision";

interface QuestionCardProps {
  question: Question;
  selectedOptionId?: number;
  isAnswered: boolean;
  isCorrectAnswer: boolean;
  correctOptionId?: number;
  explanation?: Explanation;
  tips: Tip[];
  showExplanation: boolean;
  showTips: boolean;
  /** Content language code (am/om/ti/en). */
  contentLanguage: string;
  /** Book section reference (e.g. "3.2"); the "Read in book" link is hidden when absent. */
  bookSection?: string | null;
  onOpenBookSection?: () => void;
  onSelectOption: (optionId: number) => void;
  onToggleExplanation: () => void;
  onToggleTips: () => void;
}

/** Practice question body: media, text, answer options with instant feedback, explanation and tips. */
export function QuestionCard({
  question,
  selectedOptionId,
  isAnswered,
  isCorrectAnswer,
  correctOptionId,
  explanation,
  tips,
  showExplanation,
  showTips,
  contentLanguage,
  bookSection,
  onOpenBookSection,
  onSelectOption,
  onToggleExplanation,
  onToggleTips,
}: QuestionCardProps) {
  const { t } = useTranslation();

  const questionText = getLocalizedText(question.text, question.translations, contentLanguage, [
    "question",
    "text",
    "body",
  ]);
  const assets = sortAssets(question.assets);

  // Lock options once the answer is correct or has been submitted.
  const optionsLocked = isCorrectAnswer || isAnswered;
  const feedbackKnown = selectedOptionId !== undefined && correctOptionId !== undefined;
  const chosenCorrect = feedbackKnown && selectedOptionId === correctOptionId;

  return (
    <View className="pb-6">
      {assets.length > 0 ? (
        <AssetRenderer assets={assets} />
      ) : question.imageUrl ? (
        <ImageViewer asset={{ url: question.imageUrl }} />
      ) : null}

      <Text variant="h3" accessibilityRole="header" className="mt-1">
        {questionText}
      </Text>

      <OptionList
        options={question.options}
        selectedOptionId={selectedOptionId}
        correctOptionId={correctOptionId}
        answerLocked={optionsLocked}
        onSelectOption={onSelectOption}
        contentLanguage={contentLanguage}
        haptic={false}
      />

      <View className="mt-4 flex-row flex-wrap items-center gap-2">
        {feedbackKnown ? (
          <Badge
            label={chosenCorrect ? t("history.correct") : t("history.incorrect")}
            tone={chosenCorrect ? "success" : "danger"}
            icon={chosenCorrect ? Check : X}
            className="me-1"
          />
        ) : null}
        <Chip label={t("question.explanation")} icon={Lightbulb} selected={showExplanation} onPress={onToggleExplanation} />
        {tips.length > 0 ? (
          <Chip label={t("question.tips")} icon={Sparkles} selected={showTips} onPress={onToggleTips} />
        ) : null}
      </View>

      {showExplanation && explanation ? (
        <ExplanationPanel explanation={explanation} contentLanguage={contentLanguage} />
      ) : null}

      {showTips && tips.length > 0 ? <TipsPanel tips={tips} contentLanguage={contentLanguage} /> : null}

      {/* M-2: deep link to reader section (no question carries a section reference yet) */}
      {bookSection && onOpenBookSection ? (
        <Button
          title={t("question.readInBook", { section: bookSection })}
          variant="ghost"
          icon={BookOpen}
          fullWidth={false}
          onPress={onOpenBookSection}
          className="mt-3"
        />
      ) : null}
    </View>
  );
}
