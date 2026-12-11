import { useMemo } from "react";
import { View } from "react-native";
import { OptionCard, Text } from "@/components/ui";
import { LanguageButton } from "@/components/language";
import { AssetRenderer } from "@/components/revision";
import { sortAssets } from "@/utils/content-utils";
import { getAssetUrl } from "@/utils/asset-url";
import type { MockTestQuestionDetail } from "@/types/mock-test";
import { getOptionText, getQuestionText } from "./mockTestUtils";

export interface MockQuestionViewProps {
  question: MockTestQuestionDetail;
  /** Currently chosen option id, if any. */
  selectedOptionId?: number;
  onSelect: (questionId: number, optionId: number) => void;
  /** Content language code (am / om / ti / en). */
  languageCode: string;
}

/**
 * One mock-test question: category + language switch, optional media, the
 * question and its answers. No correctness feedback during a mock test.
 */
export function MockQuestionView({ question, selectedOptionId, onSelect, languageCode }: MockQuestionViewProps) {
  const options = useMemo(
    () => [...(question.options ?? [])].sort((a, b) => a.position - b.position),
    [question.options],
  );
  const assets = useMemo(() => sortAssets(question.assets ?? []), [question.assets]);

  return (
    <View className="pt-4">
      <View className="mb-3 flex-row items-center justify-between gap-3">
        <Text variant="captionStrong" tone="primary" className="flex-1" numberOfLines={2}>
          {question.categoryName}
        </Text>
        <LanguageButton />
      </View>

      {assets.length > 0 ? (
        <View className="mb-4 overflow-hidden rounded-card">
          <AssetRenderer assets={assets} />
        </View>
      ) : null}

      <Text variant="h3" className="mb-5">
        {getQuestionText(question, languageCode)}
      </Text>

      <View accessibilityRole="radiogroup" className="gap-3">
        {options.map((option, index) => (
          <OptionCard
            key={option.id}
            index={index}
            text={getOptionText(option, languageCode)}
            imageUri={option.asset?.url ? getAssetUrl(option.asset.url) : null}
            state={selectedOptionId === option.id ? "selected" : "idle"}
            onPress={() => onSelect(question.questionId, option.id)}
          />
        ))}
      </View>
    </View>
  );
}
