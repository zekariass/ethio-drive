import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, ChevronLeft, ChevronRight } from "lucide-react-native";
import { Button } from "@/components/ui";

interface RevisionNavigationBarProps {
  canGoPrevious: boolean;
  canGoNext: boolean;
  /** Next becomes Finish. */
  isFinalQuestion: boolean;
  isLoading: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

/** Previous / Next (Finish) pair for the sticky footer. */
export function RevisionNavigationBar({
  canGoPrevious,
  canGoNext,
  isFinalQuestion,
  isLoading,
  onPrevious,
  onNext,
}: RevisionNavigationBarProps) {
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-3">
      <View className="flex-1">
        <Button
          title={t("question.previous")}
          variant="secondary"
          icon={ChevronLeft}
          onPress={onPrevious}
          disabled={!canGoPrevious || isLoading}
        />
      </View>
      <View className="flex-1">
        <Button
          title={isFinalQuestion ? t("question.finish") : t("question.next")}
          iconRight={isFinalQuestion ? Check : ChevronRight}
          onPress={onNext}
          disabled={!canGoNext}
          loading={isLoading}
        />
      </View>
    </View>
  );
}
