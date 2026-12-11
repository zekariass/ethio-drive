import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Alert, View } from "react-native";
import { useTranslation } from "react-i18next";
import { FlagOff, Lightbulb, Sparkles } from "lucide-react-native";
import { Button, Chip } from "@/components/ui";
import { useFlaggedQuestionsStore } from "@/store/flagged-questions";
import { useLanguageStore } from "@/store/language";
import { getLocalizedText, sortAssets } from "@/utils/content-utils";
import { OptionList } from "./OptionList";
import { AssetRenderer } from "./ImageViewer";
import { ExplanationPanel } from "./ExplanationPanel";
import { TipsPanel } from "./TipsPanel";
import { QuestionAccordionItem, type AnswerStatus } from "./QuestionAccordionItem";
import type { FlaggedQuestionResponse } from "@/types/flagged-questions";

interface FlaggedQuestionAccordionProps {
  flaggedQuestion: FlaggedQuestionResponse;
  isExpanded: boolean;
  onToggle: () => void;
}

/** One flagged question: tap to expand, answer again, read explanation/tips, or remove the flag. */
export function FlaggedQuestionAccordion({ flaggedQuestion, isExpanded, onToggle }: FlaggedQuestionAccordionProps) {
  const { t } = useTranslation();
  const { question, userAttempt } = flaggedQuestion;
  const questionId = question.id;
  const language = useLanguageStore((s) => s.language);

  const [isRemoving, setIsRemoving] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<number | undefined>(undefined);
  const hasAutoShownRef = useRef(false);

  const showExplanation = useFlaggedQuestionsStore((s) => s.showExplanation);
  const showTips = useFlaggedQuestionsStore((s) => s.showTips);
  const explanations = useFlaggedQuestionsStore((s) => s.explanations);
  const tips = useFlaggedQuestionsStore((s) => s.tips);
  const toggleShowExplanation = useFlaggedQuestionsStore((s) => s.toggleShowExplanation);
  const toggleShowTips = useFlaggedQuestionsStore((s) => s.toggleShowTips);
  const removeFlag = useFlaggedQuestionsStore((s) => s.removeFlag);
  const fetchExplanation = useFlaggedQuestionsStore((s) => s.fetchExplanation);
  const fetchTips = useFlaggedQuestionsStore((s) => s.fetchTips);

  const correctOption = useMemo(() => question.options.find((opt) => opt.isCorrect), [question.options]);
  const isExplanationShown = showExplanation[questionId] ?? false;
  const isTipsShown = showTips[questionId] ?? false;
  const explanation = explanations[questionId];
  const questionTips = tips[questionId];
  const hasTips = questionTips === undefined || questionTips.length > 0;

  const questionText = useMemo(() => {
    const original = question.question || question.text || "";
    if (!question.translations) return original;
    return getLocalizedText(original, question.translations, language, ["question", "text"]);
  }, [question, language]);

  // Auto-show explanation & tips on first option selection
  useEffect(() => {
    if (selectedOptionId !== undefined && !hasAutoShownRef.current) {
      hasAutoShownRef.current = true;
      if (!showExplanation[questionId]) toggleShowExplanation(questionId);
      if (!showTips[questionId] && hasTips) toggleShowTips(questionId);
    }
  }, [selectedOptionId, questionId, showExplanation, showTips, toggleShowExplanation, toggleShowTips, hasTips]);

  // Prefetch on expand
  useEffect(() => {
    if (isExpanded) {
      fetchExplanation(questionId);
      fetchTips(questionId);
    }
  }, [isExpanded, questionId, fetchExplanation, fetchTips]);

  // Ensure data when panels are shown but data is missing
  useEffect(() => {
    if (isTipsShown && questionTips === undefined) fetchTips(questionId);
  }, [isTipsShown, questionTips, questionId, fetchTips]);

  useEffect(() => {
    if (isExplanationShown && !explanation) fetchExplanation(questionId);
  }, [isExplanationShown, explanation, questionId, fetchExplanation]);

  const handleSelectOption = useCallback(
    (optionId: number) => {
      if (selectedOptionId !== undefined) return;
      setSelectedOptionId(optionId);
    },
    [selectedOptionId],
  );

  const handleUnflag = useCallback(async () => {
    if (isRemoving) return;
    setIsRemoving(true);
    try {
      await removeFlag(questionId);
    } catch {
      setIsRemoving(false);
      Alert.alert(t("common.errorTitle"), t("flagged.failedToUnflag"));
    }
  }, [isRemoving, removeFlag, questionId, t]);

  const sortedAssets = useMemo(() => sortAssets(question.assets), [question.assets]);

  const status: AnswerStatus =
    userAttempt?.isCorrect === true ? "correct" : userAttempt?.isCorrect === false ? "wrong" : "unknown";
  const statusLabel =
    status === "correct" ? t("flagged.correct") : status === "wrong" ? t("flagged.incorrect") : t("flagged.unknown");

  return (
    <QuestionAccordionItem
      overline={question.categoryName}
      text={questionText}
      status={status}
      statusLabel={statusLabel}
      expanded={isExpanded}
      onToggle={onToggle}
    >
      {sortedAssets.length > 0 ? <AssetRenderer assets={sortedAssets} /> : null}

      <OptionList
        options={question.options}
        selectedOptionId={selectedOptionId}
        correctOptionId={selectedOptionId !== undefined ? correctOption?.id : undefined}
        answerLocked={selectedOptionId !== undefined}
        onSelectOption={handleSelectOption}
        contentLanguage={language}
      />

      <View className="mt-4 flex-row flex-wrap items-center gap-2">
        <Chip
          label={t("flagged.explanation")}
          icon={Lightbulb}
          selected={isExplanationShown}
          onPress={() => toggleShowExplanation(questionId)}
        />
        {hasTips ? (
          <Chip label={t("flagged.tips")} icon={Sparkles} selected={isTipsShown} onPress={() => toggleShowTips(questionId)} />
        ) : null}
      </View>

      {isExplanationShown ? (
        <ExplanationPanel explanation={explanation} contentLanguage={language} loading={!explanation} />
      ) : null}

      {isTipsShown ? (
        <TipsPanel
          tips={questionTips}
          contentLanguage={language}
          loading={questionTips === undefined}
          emptyText={t("flagged.noTips")}
        />
      ) : null}

      <Button
        title={isRemoving ? t("flagged.removing") : t("flagged.unflag")}
        variant="ghost"
        size="sm"
        icon={FlagOff}
        loading={isRemoving}
        fullWidth={false}
        onPress={handleUnflag}
        className="mt-3"
      />
    </QuestionAccordionItem>
  );
}
