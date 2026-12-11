import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Button, ScreenFooter } from "@/components/ui";
import { SignDotIndicators } from "./SignDotIndicators";

interface SignNavFooterProps {
  /** 0-based current sign. */
  current: number;
  total: number;
  canGoPrevious: boolean;
  canGoNext: boolean;
  loadingMore: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

/** Sticky Prev / Next bar with position dots. */
export function SignNavFooter({
  current,
  total,
  canGoPrevious,
  canGoNext,
  loadingMore,
  onPrevious,
  onNext,
}: SignNavFooterProps) {
  const { t } = useTranslation();
  return (
    <ScreenFooter>
      <SignDotIndicators total={total} current={current} className="mb-3" />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button
            title={t("trafficSigns.detail.previous")}
            variant="secondary"
            icon={ChevronLeft}
            onPress={onPrevious}
            disabled={!canGoPrevious}
          />
        </View>
        <View className="flex-1">
          <Button
            title={t("trafficSigns.detail.next")}
            iconRight={ChevronRight}
            onPress={onNext}
            disabled={!canGoNext}
            loading={loadingMore}
          />
        </View>
      </View>
    </ScreenFooter>
  );
}
