import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Card, Divider, ProgressBar, Text } from "@/components/ui";
import type { MockTestCategoryBreakdown } from "@/types/mock-test";
import { getLocalizedString, safeRatio, scoreTone } from "./mockTestUtils";

export interface CategoryBreakdownProps {
  categories: MockTestCategoryBreakdown[];
  languageCode: string;
}

/** Per-category result rows: name, correct/total, percentage and a bar. */
export function CategoryBreakdown({ categories, languageCode }: CategoryBreakdownProps) {
  const { t } = useTranslation();
  if (!categories.length) return null;

  return (
    <View>
      <Text variant="h3" accessibilityRole="header" className="mb-3 mt-6">
        {t("mockTest.result.categoryBreakdown")}
      </Text>
      <Card padding="none">
        {categories.map((cat, i) => {
          const ratio = safeRatio(cat.correctAnswers, cat.totalQuestions);
          const tone = scoreTone(ratio);
          const name = getLocalizedString(cat.categoryName, cat.translations, languageCode, [
            "name",
            "categoryName",
            "text",
          ]);
          return (
            <View key={cat.categoryId}>
              {i > 0 ? <Divider className="mx-4" /> : null}
              <View className="px-4 py-3.5">
                <View className="mb-2 flex-row items-start justify-between gap-3">
                  <Text variant="callout" weight="medium" className="flex-1" numberOfLines={2}>
                    {name}
                  </Text>
                  <Text variant="label" tone={tone === "accent" ? "accent" : tone}>
                    {Math.round(ratio * 100)}%
                  </Text>
                </View>
                <ProgressBar value={ratio} tone={tone} height={6} accessibilityLabel={name} />
                <Text variant="caption" tone="muted" className="mt-1.5">
                  {cat.correctAnswers}/{cat.totalQuestions}
                </Text>
              </View>
            </View>
          );
        })}
      </Card>
    </View>
  );
}
