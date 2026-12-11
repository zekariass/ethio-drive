import { View } from "react-native";
import { OptionCard, type OptionState } from "@/components/ui";
import { getLocalizedText } from "@/utils/content-utils";
import { getAssetUrl } from "@/utils/asset-url";
import type { QuestionOption } from "@/types/revision";

interface OptionListProps {
  options: QuestionOption[];
  selectedOptionId?: number;
  correctOptionId?: number;
  /** No more changes allowed (correct answer found or answer submitted). */
  answerLocked: boolean;
  /** Omit for a read-only list. */
  onSelectOption?: (optionId: number) => void;
  /** Content language code (am/om/ti/en). */
  contentLanguage: string;
  /** Haptic tick on press (default true). Turn off when the caller fires its own feedback. */
  haptic?: boolean;
}

/**
 * Visual state of one option.
 * - nothing chosen → idle
 * - chosen and the correct answer is known → chosen right/wrong, the correct one "correct", the rest dimmed
 * - chosen but correctness unknown → "selected"
 */
export function getOptionState(
  optionId: number,
  selectedOptionId: number | undefined,
  correctOptionId: number | undefined,
  answerLocked: boolean,
): OptionState {
  if (!selectedOptionId) return "idle";
  const isSelected = optionId === selectedOptionId;
  if (answerLocked || correctOptionId !== undefined) {
    if (optionId === correctOptionId) return "correct";
    if (isSelected) return correctOptionId === undefined ? "selected" : "wrong";
    return "dimmed";
  }
  return isSelected ? "selected" : "idle";
}

/** Answer options as full-width OptionCards with ሀ ለ ሐ መ letters (A B C D for en/om). */
export function OptionList({
  options,
  selectedOptionId,
  correctOptionId,
  answerLocked,
  onSelectOption,
  contentLanguage,
  haptic = true,
}: OptionListProps) {
  const latinLetters = contentLanguage === "en" || contentLanguage === "om";

  return (
    <View className="mt-4 gap-3">
      {options.map((option, index) => {
        const text = getLocalizedText(option.text, option.translations, contentLanguage, ["text", "body", "label"]);
        const imageUri = option.asset?.url ? getAssetUrl(option.asset.url) : null;
        return (
          <OptionCard
            key={option.id}
            index={index}
            text={text}
            imageUri={imageUri}
            latinLetters={latinLetters}
            haptic={haptic}
            state={getOptionState(option.id, selectedOptionId, correctOptionId, answerLocked)}
            disabled={answerLocked || !onSelectOption}
            onPress={onSelectOption ? () => onSelectOption(option.id) : undefined}
          />
        );
      })}
    </View>
  );
}
