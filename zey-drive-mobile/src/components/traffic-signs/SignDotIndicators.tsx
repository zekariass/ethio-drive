import { View } from "react-native";
import { cn } from "@/components/ui";

interface SignDotIndicatorsProps {
  total: number;
  /** 0-indexed current sign. */
  current: number;
  className?: string;
}

const MAX_DOTS = 9;

/** Position dots; with many signs a window of dots follows the current one. */
export function SignDotIndicators({ total, current, className }: SignDotIndicatorsProps) {
  if (total <= 1) return null;
  const count = Math.min(total, MAX_DOTS);
  const start = Math.max(0, Math.min(current - Math.floor(count / 2), total - count));

  return (
    <View
      className={cn("flex-row items-center justify-center gap-1.5", className)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, i) => {
        const index = start + i;
        const active = index === current;
        const edge = (i === 0 && start > 0) || (i === count - 1 && start + count < total);
        return (
          <View
            key={index}
            className={cn(
              "rounded-full",
              active ? "h-2 w-5 bg-primary dark:bg-primary-dark" : "bg-line dark:bg-line-dark",
              !active && (edge ? "h-1 w-1" : "h-2 w-2"),
            )}
          />
        );
      })}
    </View>
  );
}
