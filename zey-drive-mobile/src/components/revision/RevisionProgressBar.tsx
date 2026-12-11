import { View } from "react-native";
import { ProgressBar } from "@/components/ui";

interface RevisionProgressBarProps {
  currentIndex: number;
  totalQuestions: number;
}

/** Thin progress bar under the question header. */
export function RevisionProgressBar({ currentIndex, totalQuestions }: RevisionProgressBarProps) {
  const value = totalQuestions > 0 ? (currentIndex + 1) / totalQuestions : 0;
  return (
    <View className="px-screen pb-2">
      <ProgressBar value={value} height={6} accessibilityLabel={`${currentIndex + 1} / ${totalQuestions}`} />
    </View>
  );
}
