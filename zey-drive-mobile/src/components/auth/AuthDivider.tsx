import { View } from "react-native";
import { Text, cn } from "@/components/ui";

/** Horizontal rule with a centred label, e.g. "or". */
export function AuthDivider({ label, className }: { label: string; className?: string }) {
  return (
    <View className={cn("my-6 flex-row items-center", className)} accessibilityRole="none">
      <View className="h-px flex-1 bg-line dark:bg-line-dark" />
      <Text variant="caption" tone="muted" className="mx-4">
        {label}
      </Text>
      <View className="h-px flex-1 bg-line dark:bg-line-dark" />
    </View>
  );
}
